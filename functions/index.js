const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();
const auth = getAuth();
const db = getFirestore();

const ALLOWED_ROLES = new Set([
  "mr", "hr", "management", "admin", "accounts", "field_officer", "other"
]);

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
  if (!employee || employee.active !== true) {
    throw new HttpsError("permission-denied", "Account is inactive.");
  }
  if (!allowedRoles.some(role => (employee.roles || []).includes(role))) {
    throw new HttpsError("permission-denied", "You do not have permission.");
  }
  return { caller, employee };
}

async function audit(actorUid, action, details = {}) {
  await db.collection("auditLogs").add({
    actorUid,
    action,
    details,
    createdAt: FieldValue.serverTimestamp()
  });
}

function normalizeIndianMobile(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (!/^\d{10}$/.test(digits)) throw new HttpsError("invalid-argument", "Enter a valid 10-digit Indian mobile number.");
  return "+91" + digits;
}

exports.bootstrapAdmin = onCall(async (request) => {
  requireAuth(request);
  const token = String(request.data?.bootstrapToken || "");
  const expected = process.env.ADMIN_BOOTSTRAP_TOKEN;
  if (!expected || token !== expected) {
    throw new HttpsError("permission-denied", "Invalid bootstrap token.");
  }

  const existing = await db.collection("employees").where("roles", "array-contains", "admin").limit(1).get();
  if (!existing.empty) throw new HttpsError("failed-precondition", "Admin already exists.");

  const caller = await auth.getUser(request.auth.uid);
  await auth.setCustomUserClaims(caller.uid, { roles: ["admin"] });
  await db.collection("employees").doc(caller.uid).set({
    employeeId: String(request.data?.employeeId || "ADMIN001"),
    name: String(request.data?.name || caller.displayName || "Administrator"),
    mobile: caller.phoneNumber || "",
    department: "Administration",
    designation: "Administrator",
    roles: ["admin"],
    active: true,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });
  await audit(caller.uid, "bootstrap_admin", {});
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
  const roles = Array.isArray(data.roles) ? data.roles : [];

  if (!name || !employeeId || !department || !designation) {
    throw new HttpsError("invalid-argument", "Name, employee ID, department and designation are required.");
  }
  if (password.length < 8) {
    throw new HttpsError("invalid-argument", "Password must contain at least 8 characters.");
  }
  if (!roles.length || roles.some(role => !ALLOWED_ROLES.has(role))) {
    throw new HttpsError("invalid-argument", "Select valid employee roles.");
  }

  let user;
  try {
    user = await auth.createUser({
      uid: employeeId,
      displayName: name,
      phoneNumber: mobile,
      password,
      disabled: false
    });
  } catch (error) {
    if (error.code === "auth/phone-number-already-exists" || error.code === "auth/uid-already-exists") {
      throw new HttpsError("already-exists", "Employee ID or mobile number already exists.");
    }
    throw new HttpsError("internal", "Employee account could not be created.");
  }

  await auth.setCustomUserClaims(user.uid, { roles });
  await db.collection("employees").doc(user.uid).set({
    employeeId,
    name,
    mobile,
    department,
    designation,
    roles,
    active: true,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  });
  await audit(request.auth.uid, "create_employee", { employeeId, roles });
  return { success: true, uid: user.uid };
});

exports.updateEmployeeStatus = onCall(async (request) => {
  await requireRole(request, ["admin"]);
  const uid = String(request.data?.uid || "");
  const active = request.data?.active === true;
  if (!uid) throw new HttpsError("invalid-argument", "Employee is required.");
  await auth.updateUser(uid, { disabled: !active });
  await db.collection("employees").doc(uid).set({
    active,
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });
  await audit(request.auth.uid, "update_employee_status", { uid, active });
  return { success: true };
});

exports.updateEmployeeRoles = onCall(async (request) => {
  await requireRole(request, ["admin"]);
  const uid = String(request.data?.uid || "");
  const roles = Array.isArray(request.data?.roles) ? request.data.roles : [];
  if (!uid) throw new HttpsError("invalid-argument", "Employee is required.");
  if (!roles.length || roles.some(role => !ALLOWED_ROLES.has(role))) {
    throw new HttpsError("invalid-argument", "Select valid employee roles.");
  }
  await auth.setCustomUserClaims(uid, { roles });
  await db.collection("employees").doc(uid).set({
    roles,
    updatedAt: FieldValue.serverTimestamp()
  }, { merge: true });
  await audit(request.auth.uid, "update_employee_roles", { uid, roles });
  return { success: true };
});

exports.submitDailyReport = onCall(async (request) => {
  await requireRole(request, ["mr", "field_officer", "other"]);
  const data = request.data || {};
  const report = {
    uid: request.auth.uid,
    reportDate: String(data.reportDate || ""),
    doctorVisits: Number(data.doctorVisits || 0),
    chemistVisits: Number(data.chemistVisits || 0),
    stockistVisits: Number(data.stockistVisits || 0),
    salesValue: Number(data.salesValue || 0),
    achievements: String(data.achievements || "").trim().slice(0, 5000),
    nextPlan: String(data.nextPlan || "").trim().slice(0, 5000),
    createdAt: FieldValue.serverTimestamp()
  };
  if (!report.reportDate || !report.achievements) {
    throw new HttpsError("invalid-argument", "Date and achievements are required.");
  }
  await db.collection("dailyReports").add(report);
  return { success: true };
});

exports.submitExpense = onCall(async (request) => {
  await requireRole(request, ["mr", "field_officer", "accounts", "other"]);
  const data = request.data || {};
  const amount = Number(data.amount);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new HttpsError("invalid-argument", "Enter a valid expense amount.");
  }
  await db.collection("expenses").add({
    uid: request.auth.uid,
    category: String(data.category || "").slice(0, 100),
    amount,
    description: String(data.description || "").slice(0, 2000),
    status: "pending",
    createdAt: FieldValue.serverTimestamp()
  });
  return { success: true };
});
