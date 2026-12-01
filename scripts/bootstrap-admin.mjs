// Run only on a trusted, private computer:
//   cd scripts
//   npm install
//   npm run bootstrap-admin
// Delete this directory after bootstrap succeeds.

import prompts from "prompts";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { getFunctions, httpsCallable } from "firebase/functions";

import { firebaseConfig } from "../firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const functions = getFunctions(app, "us-central1");

console.log("AVERIN first-admin bootstrap");
console.log("Use this only once, on a trusted computer, after Cloud Functions are deployed.");
console.log("No credentials are written to this script or repository.\n");

const answers = await prompts([
  { type: "text", name: "email", message: "Initial admin email", validate: v => v.includes("@") || "Enter a valid email" },
  { type: "password", name: "password", message: "Initial admin password" },
  { type: "password", name: "bootstrapToken", message: "ADMIN_BOOTSTRAP_TOKEN secret value" },
  { type: "text", name: "employeeId", message: "Admin Employee ID", initial: "ADMIN001", validate: v => /^[A-Za-z0-9._-]{3,40}$/.test(v) || "Use 3–40 letters, digits, dot, underscore or hyphen" },
  { type: "text", name: "name", message: "Admin name", validate: v => v.trim().length > 0 || "Name is required" }
]);

if (!answers.email || !answers.password || !answers.bootstrapToken || !answers.employeeId || !answers.name) {
  console.error("Bootstrap cancelled or incomplete.");
  process.exit(1);
}

const expectedEmail = `${answers.employeeId.trim().toLowerCase()}@averinventures.firebaseapp.com`;
if (answers.email.trim().toLowerCase() !== expectedEmail) {
  console.error(`The login email must match Employee ID: ${expectedEmail}`);
  process.exit(1);
}

try {
  await signInWithEmailAndPassword(auth, answers.email.trim(), answers.password);
  const bootstrapAdmin = httpsCallable(functions, "bootstrapAdmin");
  const result = await bootstrapAdmin({
    bootstrapToken: answers.bootstrapToken,
    employeeId: answers.employeeId.trim(),
    name: answers.name.trim()
  });
  console.log("\nSuccess:", result.data);
  console.log("Admin profile created. Sign in to the employee portal now.");
} catch (error) {
  const code = error.code ? `${error.code}: ` : "";
  console.error(`\nBootstrap failed: ${code}${error.message || error}`);
  process.exitCode = 1;
} finally {
  await signOut(auth).catch(() => {});
}
