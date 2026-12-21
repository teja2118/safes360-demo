SafeS 360 - HOW TO RUN IT ON YOUR COMPUTER
==========================================

You do not need programming experience, paid accounts or API keys.

You need:
  - a Windows 10 or 11 computer (64-bit)
  - an internet connection
  - about 4 GB of free disk space


STEP 1 - EXTRACT THE ZIP
------------------------
1. Right-click SafeS360.zip and choose "Extract All...".
2. As the destination type  C:\  and press Extract.
3. Open the new folder  C:\SafeS360

Please do not use a folder inside OneDrive, or a folder with Cyrillic
letters in its path. SETUP tells you if the place is not suitable.


STEP 2 - SET IT UP (only once)
------------------------------
1. Double-click  SETUP.bat
2. If Windows shows "Windows protected your PC", choose "More info" and then
   "Run anyway". This appears for scripts that come from another computer.
3. Wait. It can take 5 to 20 minutes, depending on your internet connection.
   A lot of text will appear. That is normal.
4. When you see "SETUP IS COMPLETE", write down the administrator password
   shown there. Then press any key to close the window.


STEP 3 - START IT
-----------------
1. Double-click  START.bat
2. If Windows Firewall asks about Node.js, allow private networks.
   This is only needed for using the app on a phone.
3. The website opens in your browser by itself.
4. Keep the black window open while you use SafeS 360.

To stop: click the black window and press Enter.
Next time, only STEP 3 is needed.


LOGGING IN
----------
Parent (demo):   open "Login" and press the demo button. No password.
Your own parent: press "Register" and create an account.
Administrator:   admin@safes360.example, with the password from STEP 2.
                 Forgot it? Open the file named  .env  with Notepad and
                 look for ADMIN_PASSWORD.

The website starts in Macedonian. Use the MK / EN switch for English.


TRY THE GPS SIMULATION
----------------------
1. Log in with the demo button.
2. Open "GPS Map" in the menu on the left.
3. Choose a scenario and press Start. The child walks on real streets,
   and notifications appear when the child leaves home, changes the route
   or arrives at school.
4. You can also choose your own route between any two addresses.

All demo movement, pulse and battery data is simulated and labelled so.
No real shoe is connected. More ideas: documentation\DEMO.md


THE MOBILE APP
--------------
SafeS 360 must already be running (STEP 3).

1. Double-click  START-MOBILE.bat
2. Press 1 to see the app in your browser. This is the easiest way.
   Make the browser window narrow so that it looks like a phone.

On a real phone (press 2 instead):
1. Install "Expo Go" from Google Play or the App Store.
2. Connect the phone to the same Wi-Fi as the computer.
3. Scan the QR code with Expo Go (Android) or the Camera app (iPhone).
   If Expo Go says the project version is not supported, use option 1.


IF SOMETHING GOES WRONG
-----------------------
"Please extract the ZIP first"
    You opened the file inside the ZIP. Do STEP 1.

"The packages could not be downloaded"
    Check the internet connection and run SETUP.bat again. It continues
    safely. A company or school network may block it.

"Another program is using port ..."
    SafeS 360 may already be open in another window. Otherwise restart the
    computer and try START.bat again.

The map is empty or address search does not work
    Check the internet connection. The free map service can also be busy
    for a moment. Wait a minute and refresh the page.

The demo data looks messy
    Log in with the demo button, open Settings and press "Reset demo data".

Start again from zero
    Stop SafeS 360, delete the folder C:\SafeS360 and begin with STEP 1.
    This also deletes the accounts and data you created.


WHAT IT DOES ON YOUR COMPUTER
-----------------------------
Everything stays inside the SafeS360 folder, including its own database and
its own copies of Node.js and PostgreSQL. It does not change other programs
or databases. If the free Microsoft Visual C++ component is missing, SETUP
installs it and Windows asks for your permission first.

To remove SafeS 360: stop it and delete the folder.

Developers: see README.md and the documentation folder.
