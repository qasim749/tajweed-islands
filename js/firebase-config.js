/* Tajweed Islands – online multiplayer settings
   While this is null, multiplayer runs in TEST MODE: it only works between tabs in the same browser.
   To play with friends on other computers, create a free Firebase project and paste its web config here.
   Step-by-step instructions are in README.md ("Turning on online multiplayer").

   Example:
   window.TI_FIREBASE = {
     apiKey: "AIza...",
     authDomain: "your-project.firebaseapp.com",
     databaseURL: "https://your-project-default-rtdb.firebaseio.com",
     projectId: "your-project",
     appId: "1:1234567890:web:abcdef"
   };
   These keys are safe to publish: the security rules in database.rules.json protect the data. */
window.TI_FIREBASE = null;
