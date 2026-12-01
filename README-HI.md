# AVERIN Employee Portal — Hindi Setup

यह portal `/employee-portal.html` पर चलता है और Firebase Authentication + Cloud Firestore का उपयोग करता है। अभी वेबसाइट GitHub Pages पर static है। Login तभी काम करेगा जब Firebase project में नीचे दिया setup पूरा करके rules/functions deploy किए जाएँ। Firebase config में public web-app values हैं; service-account JSON या private key कभी browser/GitHub में न रखें।

## अभी repository में क्या है

- `employee-portal.html` — Employee ID/email + password login, profile, role-based modules, attendance, visits, daily reports, expenses/TA-DA, leave requests, employee directory और Admin employee-creation UI.
- `firebase-config.js` — आपके दिए Firebase web configuration.
- `firebase.json`, `firestore.rules`, `firestore.indexes.json` — Firebase CLI config और database policy.
- `functions/` — server-side employee creation, account status/role changes, first-admin bootstrap, daily report और expense callable functions.
- `manifest.webmanifest`, `service-worker.js` — PWA installation/offline shell.

## Firebase Console setup

1. Project `averin-employee-portal` खोलें.
2. **Authentication → Get started → Sign-in method → Email/Password** enable करें. Phone OTP enable न करें—SMS charges हो sakte hain.
3. **Firestore Database** create करें. Production mode चुनें; deployment के समय repository वाला `firestore.rules` publish करना होगा.
4. Firebase web app config `firebase-config.js` में पहले से लगा है. Web API key public identifier है, secret नहीं; database access rules से सुरक्षित होना चाहिए.
5. Authentication account IDs portal में Employee ID को email alias बनाकर sign in करते हैं: `employeeid@averinventures.firebaseapp.com`. Admin-created users ke liye function ye alias banata hai. Employee ID lowercase login karein. Firebase Console se manually account banane par bhi is exact email alias ka istemal karein.

## Free plan aur billing note — pehle padhein

- GitHub Pages, Firebase Auth password sign-in aur Firestore ke kuch usage quotas free tier me ho sakte hain; quota limits aur product eligibility region/plan ke hisaab se badal sakti hain. Firebase Console ke current plan page ko check karein.
- **Cloud Functions deploy karna aam taur par Blaze billing account maangta hai.** Is repository mein employee create/role/status aur bootstrap privileged operations callable functions ke through hain. Spark par in admin operations ko secure server-side chala pana available nahi. Billing enable karne se pehle approval lein; budget alerts set karein. Budget alerts hard spending cap nahi hote.
- Phone OTP/SMS costs per message/region ke mutabiq ho sakti hain; SMS sign-in is portal mein enabled nahi hai.
- Functions Gen 2 deploy par billing / Cloud Run requirements ho sakti hain. Kisi paid service ko bina approval enable na karein.

## Firebase CLI se deploy (local computer)

Node.js LTS aur Firebase CLI install karein. Repository clone karke uske root folder mein terminal kholen:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
cd functions && npm install && cd ..
```

Sahi Firebase project select karne ke baad pehle code/rules review karein, phir deploy:

```bash
firebase deploy --only firestore:rules,firestore:indexes,functions
```

Ye command Cloud Functions deploy ke liye billing activation maang sakti hai. Billing approval ke bina deploy continue na karein. GitHub Pages ke liye root `employee-portal.html`, `firebase-config.js`, manifest aur service worker commit/push hone par static page publish hota hai.

## Secure first-admin bootstrap

Public admin signup nahi hai. Bootstrap sirf tab chalega jab pehle se Firebase Auth mein ek initial user bana ho, secret configured ho, aur ab tak koi admin profile na ho. Is callable ke liye Secret Manager (billing) use kiya gaya hai. Secret ko GitHub ya frontend config mein na rakhein.

1. Firebase Console → Authentication mein initial user banayein. User ka email `admin001@averinventures.firebaseapp.com` jaisa employee alias ho. Password securely record karein.
2. Local random long token banayein aur secret deploy karein. Repository code abhi secret ko function options mein bind karta hai:

```bash
firebase functions:secrets:set ADMIN_BOOTSTRAP_TOKEN
```

Firebase CLI prompt mein token enter karein. Is secret ko yahan/chat mein post na karein.
3. Admin bootstrap callable ko ek martaba authenticated initial user se call karna hoga. Is UI mein bootstrap form abhi expose nahi hai; Firebase project owner/developer ko trusted local/admin script se `bootstrapAdmin({bootstrapToken, employeeId, name})` call karna hoga. Secret ko public website code mein kabhi na daalein.
4. Bootstrap se pehle function deploy ho aur `ADMIN_BOOTSTRAP_TOKEN` secret bind/deploy ho. Is operation ko ek hi baar chalayein. Agar bootstrap ke liye trusted caller setup unsure ho to ruk kar Firebase developer se madad lein.
5. Pehle admin login kar ke portal se baaki employee accounts banaye. Temporary password ko secure channel se share karein; production mein mandatory password-change flow enable karna chahiye.

## Roles

Role keys: `mr`, `hr`, `management`, `admin`, `accounts`, `field_officer`, `other`. Admin Cloud Function role assign karti hai; user Firestore profile ya roles khud modify nahi kar sakta. Profile create/update rules deny hain. Sensitive role/status changes backend functions se hi hone chahiye.

## PWA

HTTPS par `https://averinventures.github.io/averin-ventures/employee-portal.html` kholen. Chrome Android mein menu → **Install app / Add to Home screen**. Desktop Chrome/Edge mein address bar ka install icon ya menu use karein. Service worker app shell cache karta hai; offline login/Firestore write kaam nahi karega.

## Testing checklist / known limitations

- Firebase Auth aur Firestore configure + rules/functions deploy hone se pehle live login test nahi kiya gaya; isliye auth working hone ka claim nahi hai.
- Deployment ke baad real test accounts banayein, har role se login, own-record read/write, doosre user ke UID spoof attempt, role self-change and inactive-account rejection verify karein.
- Rules ya functions deploy karne se pehle Firebase Emulator Suite mein `mr`, `hr`, `admin`, `accounts` aur signed-out cases test karna strongly recommended hai.
- `employee-portal.html` ko local `file://` se na kholen; GitHub Pages/HTTPS ya local HTTP server use karein.
- Password reset/change UI, leave approval, account status management UI, notifications, target assignment, monthly aggregates aur specific indexes abhi complete nahi hain. Functions ka backend status/roles update karta hai, lekin portal UI un actions ko abhi expose nahi karta.
- Homepage navigation mein portal link abhi add nahi hai. Page direct URL se khulta hai: `https://averinventures.github.io/averin-ventures/employee-portal.html`.
- Is implementation ko production sensitive HR/payroll records ke liye use karne se pehle Firebase Security Rules ko Emulator Suite se audit karna, data retention/access policy taiyar karna aur relevant compliance review karna zaroori hai.
