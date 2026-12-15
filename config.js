/* Tao Po 3.0 settings. The only file you ever need to edit. The admin email must match firestore.rules. */
window.TAOPO_CONFIG = {
  live: true,
  firebase: {
    apiKey: "AIzaSyBSUAG1_J4Kt9LIJyCvwd4fRdjlNt0IEcE",
    authDomain: "tao-po-6dcd8.firebaseapp.com",
    projectId: "tao-po-6dcd8",
    storageBucket: "tao-po-6dcd8.firebasestorage.app",
    messagingSenderId: "224772714480",
    appId: "1:224772714480:web:05f61495310146e859b735"
  },
  admins: ["hugues.raingeard@gmail.com"], // must match the email in firestore.rules
  supportEmail: "", // add a support inbox here when you have one
  rushFee: 1000, // keep equal to the value in firestore.rules
  currency: "PHP",
  timezone: "Asia/Manila"
};
