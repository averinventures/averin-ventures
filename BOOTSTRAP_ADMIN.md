# Admin bootstrap script added

A private local script is available at `scripts/bootstrap-admin.mjs`. It prompts for the initial Admin credentials and bootstrap secret, so they are not written to GitHub or this repository.

Before running it:

1. Enable Email/Password authentication.
2. Create the initial Firebase Authentication user as `ADMIN001@averinventures.firebaseapp.com`.
3. Create Firestore.
4. Deploy `firestore.rules`, `firestore.indexes.json`, and Cloud Functions. Cloud Functions may require Blaze billing.
5. Set the `ADMIN_BOOTSTRAP_TOKEN` secret with the Firebase CLI:

```bash
firebase functions:secrets:set ADMIN_BOOTSTRAP_TOKEN
```

Run from a trusted private computer:

```bash
cd scripts
npm install
npm run bootstrap-admin
```

Enter the initial user password, the secret, Employee ID `ADMIN001`, and Admin name when prompted. The script signs in and calls `bootstrapAdmin` once. It does not print the entered password or secret.

After successful bootstrap, delete `scripts/` and rotate or prune the bootstrap token. Do not expose the initial password or token in chat, screenshots, GitHub, or the website. The Employee Portal should then be used to manage later employee accounts.
