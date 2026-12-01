const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();
const auth = getAuth();
const db = getFirestore();
const bootstrapToken = defineSecret("ADMIN_BOOTSTRAP_TOKEN");

const ALLOWED_ROLES = new Set(["mr", "hr", "management", "admin", "accounts", "field_officer", "other"]);
function requireAuth(request) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Login required.");
  return request.auth;
}
async function getEmployee(uid) {
  const snap = await db.collection("employees").doc(uid).get();
  return snap.exists ? snap.data() : null;
}
async function requireRole(request, allowedRoles) {
  const caller = requireAuth(request);
  const employee = await getEmployee(caller.uid);
  if (!employee || employee.active !== true) throw new HttpsError("permission-denied", "Account is inactive.");
  if (!allowedRoles.some(role => (employee.roles || []).includes(role))) throw new HttpsError("permission-denied", "You do not have permission.");
  return { caller, employee };
}
async function audit(actorUid, action, details = {}) {
  await db.collection("auditLogs").add({ actorUid, action, details, createdAt: FieldValue.serverTimestamp() });
}
function normalizeIndianMobile(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (!/^\d{10}$/.test(digits)) throw new HttpsError("invalid-argument", "Enter a valid 10-digit Indian mobile number.");
  return "+91" + digits;
}
function employeeEmail(employeeId) {
  if (!/^[A-Za-z0-9._-]{3,40}$/.test(employeeId)) throw new HttpsError("invalid-argument", "Employee ID must be 3–40 letters, digits, dot, underscore or hyphen.");
  return `${employeeId.toLowerCase()}@averinventures.firebaseapp.com`;
}

exports.bootstrapAdmin = onCall({ secrets: [bootstrapToken] }, async (request) => {
  const caller = requireAuth(request);
  const token = String(request.data?.bootstrapToken || "");
  if (!bootstrapToken.value() || token !== bootstrapToken.value()) throw new HttpsError("permission-denied", "Invalid bootstrap token.");
  const existing = await db.collection("employees").where("roles", "array-contains", "admin").limit(1).get();
  if (!existing.empty) throw new HttpsError("failed-precondition", "Admin already exists.");
  const user = await auth.getUser(caller.uid);
  if (!user.email || !user.email.endsWith("@averinventures.firebaseapp.com")) throw new HttpsError("failed-precondition", "Initial account must use the employee alias email format.");
  const employeeId = String(request.data?.employeeId || "").trim();
  if (employeeEmail(employeeId) !== user.email.toLowerCase()) throw new HttpsError("failed-precondition", "Employee ID must match the initial account email alias.");
  const name = String(request.data?.name || user.displayName || "Administrator").trim();
  await auth.setCustomUserClaims(user.uid, { roles: ["admin"] });
  await db.collection("employees").doc(user.uid).set({ employeeId, name, mobile: user.phoneNumber || "", department: "Administration", designation: "Administrator", roles: ["admin"], active: true, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  await audit(user.uid, "bootstrap_admin", {});
  return { success: true };
});

exports.createEmployee = onCall(async (request) => {
  await requireRole(request, ["admin"]);
  const data = request.data || {};
  const name = String(data.name || "").trim();
  const employeeId = String(data.employeeId || "").trim();
  const department = String(data.department || "").trim();
  const designation = String(data.designation || "").trim();
  const mobile = normalizeIndianMobile(data.mobile);
  const password = String(data.password || "");
  const roles = Array.isArray(data.roles) ? [...new Set(data.roles)] : [];
  if (!name || !department || !designation) throw new HttpsError("invalid-argument", "Name, department and designation are required.");
  if (password.length < 8) throw new HttpsError("invalid-argument", "Password must contain at least 8 characters.");
  if (!roles.length || roles.some(role => !ALLOWED_ROLES.has(role))) throw new HttpsError("invalid-argument", "Select valid employee roles.");
  const email = employeeEmail(employeeId);
  let user;
  try { user = await auth.createUser({ uid: employeeId, email, displayName: name, phoneNumber: mobile, password, disabled: false }); }
  catch (error) {
    if (["auth/phone-number-already-exists", "auth/uid-already-exists", "auth/email-already-exists"].includes(error.code)) throw new HttpsError("already-exists", "Employee ID, email alias or mobile number already exists.");
    throw new HttpsError("internal", "Employee account could not be created.");
  }
  try {
    await auth.setCustomUserClaims(user.uid, { roles });
    await db.collection("employees").doc(user.uid).set({ employeeId, name, mobile, department, designation, roles, active: true, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  } catch (error) {
    await auth.deleteUser(user.uid).catch(() => {});
    throw new HttpsError("internal", "Employee profile could not be created; account creation was rolled back.");
  }
  await audit(request.auth.uid, "create_employee", { employeeId, roles });
  return { success: true, uid: user.uid, email };
});

exports.updateEmployeeStatus = onCall(async (request) => {
  await requireRole(request, ["admin"]);
  const uid = String(request.data?.uid || "");
  const active = request.data?.active === true;
  if (!uid) throw new HttpsError("invalid-argument", "Employee is required.");
  if (uid === request.auth.uid && !active) throw new HttpsError("failed-precondition", "You cannot deactivate your own account.");
  await auth.updateUser(uid, { disabled: !active });
  await db.collection("employees").doc(uid).set({ active, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await audit(request.auth.uid, "update_employee_status", { uid, active });
  return { success: true };
});

exports.updateEmployeeRoles = onCall(async (request) => {
  await requireRole(request, ["admin"]);
  const uid = String(request.data?.uid || "");
  const roles = Array.isArray(request.data?.roles) ? [...new Set(request.data.roles)] : [];
  if (!uid) throw new HttpsError("invalid-argument", "Employee is required.");
  if (!roles.length || roles.some(role => !ALLOWED_ROLES.has(role))) throw new HttpsError("invalid-argument", "Select valid employee roles.");
  if (uid === request.auth.uid && !roles.includes("admin")) throw new HttpsError("failed-precondition", "You cannot remove your own admin role.");
  await auth.setCustomUserClaims(uid, { roles });
  await db.collection("employees").doc(uid).set({ roles, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await audit(request.auth.uid, "update_employee_roles", { uid, roles });
  return { success: true };
});

exports.submitDailyReport = onCall(async (request) => {
  await requireRole(request, ["mr", "field_officer", "other"]);
  const d = request.data || {};
  const report = { uid: request.auth.uid, reportDate: String(d.reportDate || ""), doctorVisits: Number(d.doctorVisits || 0), chemistVisits: Number(d.chemistVisits || 0), stockistVisits: Number(d.stockistVisits || 0), salesValue: Number(d.salesValue || 0), achievements: String(d.achievements || "").trim().slice(0, 5000), nextPlan: String(d.nextPlan || "").trim().slice(0, 5000), createdAt: FieldValue.serverTimestamp() };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(report.reportDate) || !report.achievements) throw new HttpsError("invalid-argument", "A valid date and achievements are required.");
  if ([report.doctorVisits, report.chemistVisits, report.stockistVisits, report.salesValue].some(n => !Number.isFinite(n) || n < 0)) throw new HttpsError("invalid-argument", "Report counts and sales must be non-negative numbers.");
  await db.collection("dailyReports").add(report);
  return { success: true };
});

exports.submitExpense = onCall(async (request) => {
  await requireRole(request, ["mr", "field_officer", "accounts", "other"]);
  const d = request.data || {};
  const amount = Number(d.amount);
  if (!Number.isFinite(amount) || amount < 0) throw new HttpsError("invalid-argument", "Enter a valid expense amount.");
  const ref = await db.collection("expenses").add({ uid: request.auth.uid, category: String(d.category || "").slice(0, 100), amount, description: String(d.description || "").slice(0, 2000), status: "pending", createdAt: FieldValue.serverTimestamp() });
  await audit(request.auth.uid, "submit_expense", { expenseId: ref.id });
  return { success: true };
});
