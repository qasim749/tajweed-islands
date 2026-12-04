# 🏝️ Tajweed Islands — Stage 1

A 3D browser game with realistic lighting, water and sky, where you sail between islands on Captain Baqara's free cow ferry and learn tajweed with Ms. Afra.

## How to play

**Easiest:** double-click `index.html` to open it in Chrome or Edge. You need an internet connection, because the 3D engine, fonts and Quran recitation load online.

**For the microphone (record & compare):** some browsers only allow the microphone from a web server. In this folder, run:

```
python -m http.server 8000
```

Then open http://localhost:8000.

### Controls
| | Computer | Phone / tablet |
|---|---|---|
| Walk | WASD or arrow keys (Shift to run) | Joystick (bottom left) |
| Look around | Drag with the mouse, scroll to zoom | Drag on the screen |
| Talk / interact | E, Space or Enter | ✋ button |

## What's in Stage 1
- Language menu (11 languages), then choosing a girl or boy, skin tone, and pet (cat, parrot, chick, dove)
- **The Harbor:** cozy dock, ticket booth, lanterns, Captain Baqara, his cow, and the cow ferry
- **Harbor Test:** get 4 of 5 right to skip Starter Island
- **Long ferry ride cutscene:** travel dua, dolphins, seagulls, a sailboat, and chatting with Ms. Afra and the captain
- **Starter Island:** 5 lessons (letters, harakat, sukoon & shaddah, leen letters, Ms. Afra's Color Code) and an 11-question challenge
- **Mistakes:** the challenge carries on, then you get a second try at your mistakes at the end (see Stage 5 for the exam rules)
- Day/night cycle (1 real second = 1 game minute), weather (clear, cloudy, rain, windy, fog), and turquoise shallows
- Prayer-time notices, private notebook, Save button, and autosave (on close, on tab switch, and every 30 seconds)
- No music: only nature sounds, animal sounds and recitation

## Stage 2: Makharij Isle
- A new island with a purple-roofed pavilion and **five standing stones**: the Open Space (al-Jawf), Throat (al-Ḥalq), Tongue (al-Lisān), Lips (ash-Shafatān) and Nose (al-Khayshūm). Walk up to a stone and press E to read it.
- 4 lessons: What is a Makhraj? (with a tappable mouth diagram), The Throat Letters, The Tongue Letters, and Lips, Nose & the Open Space
- A 12-question challenge (tap, listen, record), with review at the end, that earns the ticket to Noon Saakin Island
- The captain can now sail you to **any island you have a ticket for**. Passing the Harbor Test lets you sail straight to Makharij Isle.
- Special ferry dialogue on the way to Makharij (قلب "heart" vs كلب "dog")
- Ferry routes now automatically curve away from other islands

## Stage 3: Noon Saakin Island
- A new island with an orange-roofed pavilion and **four signs**: Izhar, Idgham, Iqlab and Ikhfa
- 5 lessons: Noon Saakin & Tanween, Izhar (clear), Idgham (merge, with and without ghunnah, plus the four one-word exceptions), Iqlab (change), Ikhfa (hide)
- A 12-question challenge: spot the rule in highlighted words, listen (Az-Zalzalah 7), and record (Al-Humazah 1)
- Finishing it earns the ticket to Meem Saakin Island (coming soon)
- Ferry dialogue on the way, including the captain's "Izhar dolphins"

## Stage 4: Meem Saakin Island
- A new island with a pink-roofed pavilion and **three signs**: Ikhfa Shafawi, Idgham Shafawi and Izhar Shafawi
- 4 lessons, with examples from Surah Al-Fil, Surah Quraysh and Al-Fatiha (including keeping the meem clear in عَلَيْهِمْ وَلَا)
- An 11-question challenge (spot the rule, listen to Al-Fil 1, record Al-Fil 4) that earns the ticket to Qalqalah Cliffs (coming soon)
- The HUD now shows only your next destination

## Stage 5: Qalqalah Cliffs
- A rocky island with tall grey cliffs, a blue-roofed pavilion (قُطْبُ جَدٍّ) and **five letter stones**: ق ط ب ج د
- 4 lessons: What is Qalqalah?, Minor Qalqalah (Sughra), Major Qalqalah (Kubra, including the strongest bounce on a shaddah), and Careful Bounces (no extra vowel, and no bounce if you don't stop)
- A 12-question exam (spot the qalqalah, listen to Al-Ikhlas 3, record Al-Falaq 1) that earns the ticket to Madd Desert (coming soon)
- Ferry story on the way: the first revealed word, ٱقْرَأْ, has a qalqalah

### Challenges are now real exams
- When you get a question right, Ms. Afra explains why, so you learn
- A wrong answer is not revealed. The exam carries on, and every mistake gets **one** more try at the end, with no hints
- If you get it wrong again, Ms. Afra shows the right answer and explains it
- You need **80%** to earn the ferry ticket. Otherwise Ms. Afra sends you back to your lessons to retake the exam. Scores are private.

## Stage 6: Madd Desert & Leen Aclopips
- **Madd Desert:** sand dunes, cacti, an oasis, a red-roofed pavilion and five stones (Natural, Muttasil, Munfasil, Lazim, ʿArid). 5 lessons covering counts, the dagger alif, the madda sign, نٓ / الٓمٓ (Madd Lazim) and stopping. 12-question exam.
- **Leen Aclopips** (a new island): nature merged with inventions. It has trees with metal trunks and solar-panel leaves, wind-turbine flowers that spin faster in windy weather, glass garden domes, and night-glowing bulbs. 3 signs (Leen Waw, Leen Yaa, Madd Leen), 3 lessons built around Surah Quraysh (with its story), and an 11-question exam that earns the ticket to Heavy & Light Volcano.
- Every island's lessons now use Ms. Afra's Color Code (red = hold/stretch, blue = tricky). The key is shown on every lesson menu and in the notebook.

## Stage 7: Heavy & Light Volcano
- A volcanic island with **black sand**, a smoking volcano with glowing, pulsing lava (brighter at night), steam vents, an orange-roofed pavilion (خُصَّ ضَغْطٍ قِظْ) and **four stones**: Heavy Letters, Light Letters, The Raa, and The Laam of Allah
- A **seesaw** by the pavilion: a heavy basalt rock sinks and a light pumice stone rises. Pumice also floats on the waves in the shallows.
- 4 lessons: Heavy and Light Letters (and the alif that copies the letter before it), The Raa: heavy or light?, Raa with Sukoon & Stopping (ٱرْجِعِىٓ, مِرْصَادًا, ٱلْقَدْرْ, خَيْرْ), and The Laam in Allah's Name
- A 12-question exam (spot heavy or light, listen to Al-Qadr 1, record Al-Ikhlas 1) that earns the ticket to Ghunnah Grove
- Ferry dialogue about basalt and pumice, and the "heavy moo"

## Stage 8: Ghunnah Grove
- The greenest island: a ring of big shady trees, red mushrooms, lots of flowers, two **beehives** hanging from branches, and wooden bee boxes with a jar of honey. A purple-roofed pavilion (نّ مّ) and **four stones**: What is Ghunnah?, Noon & Meem with Shaddah, Held Ghunnah, and Not Held
- **Bees** fly loops around their hives by day (they go home at night and in the rain), and you can **hear them hum** as you walk closer
- 4 lessons: What is Ghunnah? (with the nose test), Noon & Meem with Shaddah (every ayah of An-Nas has a نّ), Where Ghunnah is Held (a review of the Noon and Meem rules), and Heavy or Light Ghunnah (the ikhfa ghunnah copies the next letter's weight)
- A 12-question exam (listen to An-Nas 4, record Al-Kawthar 3) that earns the ticket to Mr. Baqara's Coastal Waqf House
- Ferry story about Surah An-Naḥl (the Bees) and the "ghunnah moo"

## Stage 9: Mr. Baqara's Coastal Waqf House
- **The captain's home:** a whitewashed cottage with a red roof, blue door and shutters, flower boxes, a smoking chimney and a red-and-white lamp tower. The windows and lamp glow at night. There are also drying fishing nets, a rowboat and crates on the beach, and hay and a water trough for the cow.
- **He's home!** On your first visit, Captain Baqara says he's home, then walks off to fish on the beach. While you are there, he sometimes catches something (a fish, a tiny fish he lets go, an old boot…). He will still sail you to other islands until you pass the exam.
- A blue-roofed pavilion (وَقْف) and **five stones** for the stop signs: مـ Must Stop, لا Do Not Stop, ج Either Is Fine, صلى Better to Continue, قلى Better to Stop
- 4 lessons: What is Waqf? (stopping at ayah ends is Sunnah, and stopping in the wrong place can change the meaning), How to Stop (sukoon, fathatan → alif, ة → haa), The Stop Signs (including the paired ∴ dots in Al-Baqarah 2, and the must-stop in Ya-Sin 76), and Out of Breath? (going back and starting again)
- A 12-question exam (listen to Al-Ikhlas 2, record An-Naṣr 3)
- **Your own dolphin:** after the exam, the captain retires at home and gives you the dolphin that followed the ferry on every trip. You choose her name (Lulu, Nur, Bahr or Zarqa).
  - She waits beside the pier of every island. Walk to the pier and choose **🐬 Ride**.
  - **Swim freely** across the sea: WASD or the joystick to steer, Shift to go fast, and E / ✋ for a **splash jump**. Swim up to any island's pier to land. You can land on the Harbor and any island you have a ticket for (or have visited).
  - From then on, the captain, his cow and the ferry stay at his house. Visit him for a chat!

## New pets
- Three new pets: 🐑 **Sheep** (woolly, with a "baa"), 🦁 **Lion Cub** (a fluffy little mane, a tufted tail and a tiny roar) and 🐻 **Bear Cub** (round ears and a grumbly huff). All 7 pets are named in every menu language.
- **Pet your pet** any time: when nothing else is nearby, press E / ✋. Your pet hops, makes its sound, and little hearts float up 💕
- **Change your pet any time** in ⚙️ Settings, without starting a new game

## Difficulty
- Choose **🙂 Easy** or **🔥 Hard** when you start a new game, and change it any time in ⚙️ Settings → General.
- **Easy:** exams work as before.
- **Hard:** three classmates (like Yusuf, Maryam and Bilal) sit every exam with you, and each question has a **1-minute timer**. If time runs out, a classmate answers first. They are right half the time, and the game says whether they were right, but not which answer they chose. Either way it counts as a miss for you, so the question comes back in your second try (which is timed too). Recording questions have no timer.
- In every exam, the written questions now come in a **shuffled order** (listening and recording stay at the end), so everyone gets their own quiz.

## Multiplayer
- **Username:** everyone chooses a unique username at the start. If someone already has it, you choose another. Usernames are checked for unkind words and long numbers (like phone numbers). Existing players are asked for one when they press Continue.
- **Friends** (⚙️ Settings → 🌐 Multiplayer): type a friend's username, press **Add**, and confirm "Are you sure?". You can have up to **30 friends**.
  - Adding a friend sends them a **friend request**. Once they add you back, you can see whether they are 🟢 online (and which island they are on) or ⚪ offline. Until then they show as "⏳ waiting".
- **Groups:** press **📨 Invite** next to an online friend. They get a pop-up and can **join your group**. A group holds up to **15 players**, and you can leave it any time.
  - In a group you see each other walking on the same island, with your **pets**, and riding your **dolphins** at sea, with name tags above your heads. Everyone keeps their own progress and tickets. When you join, the game offers to take you to your friend's island if you have a ticket for it.
  - The HUD shows 👥 and the number of players in your group.
- **Exams together:** when someone in your group starts an exam on your island, you are asked "Take it together?". Everyone gets their **own shuffled quiz**. A box at the top shows each friend's progress ("📝 Maryam 7/12", then "✅ finished!"), but **never their answers or scores**.

### Test mode (works right now)
Until online multiplayer is turned on, it runs in **test mode**: players can only meet in the same browser on one computer.
1. Open the game normally, and open it again in a **second window** with `?profile=2` at the end of the address (e.g. `index.html?profile=2`). Each profile has its own save and username.
2. Put the two windows side by side (hidden tabs pause, so the other player may seem to leave).
3. Add each other as friends, invite, and play together!

### Turning on online multiplayer (free)
1. Go to https://console.firebase.google.com, sign in with a Google account, and **create a project**. Analytics isn't needed.
2. **Build → Authentication → Get started → Sign-in method:** turn on **Anonymous**.
3. **Build → Realtime Database → Create database** (any location, start in *locked mode*). On the **Rules** tab, paste in everything from `database.rules.json` and press **Publish**.
4. **Project settings (⚙️) → Your apps → Web (`</>`)**: register an app, then copy the `firebaseConfig` values into `js/firebase-config.js` (`window.TI_FIREBASE = { apiKey: …, authDomain: …, databaseURL: …, projectId: …, appId: … }`). Make sure `databaseURL` is included.
5. Put the game online so friends can open it, e.g. with **GitHub Pages** (repo → Settings → Pages → deploy from the `main` branch). In Firebase, **Authentication → Settings → Authorized domains**, add your `…github.io` domain.

The keys in `firebase-config.js` are safe to publish. The security rules decide what each player may read and write.

### Safety notes
- Only usernames are shared: no real names, emails or locations. There is no free-text chat.
- Friendship only "works" (online status and invites) when **both** players have added each other.
- If the game is published for children under 13, check the rules where you live about children's online services (for example COPPA in the US), and consider adding a parent check before turning on online play.

## Story notes (for future islands)
- **Ms. Afra's secret:** after you get the dolphin, Ms. Afra is somehow already waiting on every island. The first time you land by dolphin, she teases: "That is a secret! I will tell you later."
- **The reveal comes 2 islands later**, on **Azan Island** (Waqf House → Wudu Island → Azan Island). There she explains she travels through a **secret tunnel system** under the islands. Don't reveal it earlier.

## The ending: Final Shoutout (planned)
The very last island. It unlocks after finishing the **Tajweed, Islamic and Full Arabic** series. The Culture series is a bonus and is not needed.
1. **Arrival in a storm:** you ride your dolphin to Final Shoutout. As you get close, a storm breaks out: dark clouds, thunder, lightning, heavy rain and **tsunami waves** all around.
2. **The dolphin flees** from the thunder, and you're left alone on the island. **You can't go back**: no dolphin, no ferry, and the island has no lessons.
3. **The island:** no rocks, only **volcanoes everywhere**, smoking and glowing under the storm.
4. **Ms. Afra** is there (she came through her secret tunnels) and tells you to take the final exam.
5. **The final exam** mixes questions from **all of Tajweed, all of the Islamic series and all of Full Arabic**.
6. **Flashbacks:** if you didn't get everything right, then when the first try ends your character has **flashbacks of everything you've done** on your journey: a dreamy montage of your own memories, like meeting Captain Baqara at the Harbor, your first ferry ride, the islands you finished, getting your dolphin, and the Tajweed party. Only after the flashbacks does the **second try** begin. The montage is built from your saved **journey memories** (see below).

### Journey memories (already saved as you play)
The game remembers the big moments of your journey, once each, with the island and the in-game day: meeting the captain, the Harbor Test, your first lesson, first ferry ride, first time on each island, every exam you pass (all right, fixed on the second try, in Hard mode or together with friends), the exams that were hard the first time, the first azan you hear, petting your pet, the captain coming home, getting your dolphin, your first ride, Ms. Afra's secret, finishing Tajweed and the celebration, your first friend, and playing together. You can read them in 📓 **Notebook → 📸 My Journey**. Saves from before this update get the big moments rebuilt from their progress.
7. **If you still haven't passed,** the storm keeps raging. Ms. Afra encourages you, and you retake the missed questions until you pass.
8. **When you pass, the storm passes:** the clouds open, the sun comes out, the sea goes calm… and the **credits roll**.
9. **After the credits,** you wake up at the **Harbor** on a sunny day with your dolphin back, and can keep exploring and replaying everything.

## The Tajweed Series celebration
- Mr. Baqara's Coastal Waqf House is now the **last island of the Tajweed series** (Final Recitation Island was removed). After its exam and the dolphin gift, Ms. Afra says something is happening on Starter Island, and the HUD shows "🎉 Next: Starter Island!"
- **On Starter Island:** strings of twinkling fairy lights and paper lanterns around the pavilion, a "Tajweed Series Complete!" banner, **fireworks** (with booms and crackles), falling **confetti**, and a cheering, clapping **crowd** of 16 friends who jump, wave and turn to look at you. Mr. Baqara puts down his fishing rod and comes too. Talk to the guests for a congratulation.
- You receive a **certificate** with your username, the date and every Tajweed island, signed by Ms. Afra and Mr. Baqara.
- Everyone asks **which series you want to go for next**: 📚 Full Arabic, 🕌 **Islamic** or 🌍 Culture. The Islamic series is available now, and the other two say "coming soon". Choosing it gives you a ticket to **Wudu Island**.
- **The Islamic series:** Wudu, Azan, Iqamah, Prayer, Jummah, Dua Islands, Prophet Islands. The Surah islands are kept for a later series.
- The lights stay up on Starter Island afterwards, and the guests go home when you leave. Saves that had already finished the Waqf House get the celebration too.

### Tiny details
- **Fireflies** come out at night on the islands, but not in the rain
- A low **volcano rumble** gets louder as you walk toward the volcano
- Pavilion boards shrink long Arabic phrases so they fit
- The sea now reaches farther south, so the next islands get proper turquoise shallows

To add a new island later: add its lessons and challenge to `js/content.js` (and to `C.ISLANDS`), and mark it `built: true` in `C.MAP`.

## Adding the azan
Put an azan recording at `assets/audio/azan.mp3`. It plays automatically at each prayer time in the game.

## Files
- `js/content.js`: all lessons, questions and ferry dialogue (the easiest file to edit)
- `js/i18n.js`: menu translations
- `js/models.js`: characters, pets, the cow ferry and scenery, plus the textures (all generated in code, no image files)
- `js/world.js`: sea, island terrain, grass, sky, lighting, weather
- `js/ui.js`: menus, dialogue, lessons, challenges
- `js/main.js`: game flow, ferry cutscene, dolphin riding and saving
- `js/net.js`: the multiplayer connection (Firebase online, or test mode between tabs)
- `js/multiplayer.js`: usernames, friends, groups, invites, other players on screen and exams together
- `js/firebase-config.js`: your Firebase keys, for online multiplayer
- `database.rules.json`: the security rules to paste into Firebase

## Notes
- Recitation audio comes from everyayah.com (Al-Husary by default, Alafasy in Settings).
- Lesson text is English for now. Menus are translated, but the translations should be checked by native speakers.
- Islamic content should be reviewed by a qualified teacher before public release.
