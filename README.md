# RobotReady

Check an ESP32 robot on paper before you switch it on: power, motors, wires and pins **together**, in English and Bangla. Then run your Arduino program on a pretend board, watch the 3D robot move, and build together with a friend.

![The page: the robot in 3D with every wire on its pin, below it the parts and what to check](docs/page.png)

## Use it

**[Open RobotReady](https://tirbik-apps.github.io/RobotReady/)** on a phone or computer. No account, nothing to install. It is always the newest version, and after the first visit it also opens without internet.

To keep your own copy: the green **Code** button, **Download ZIP**, unpack, open `index.html`.

You choose the board, the power supply and the parts. RobotReady then looks at everything together:

- **Power:** resting, usual and worst-moment current against what the supply gives, hours on a battery, what the board's own 3.3 V regulator must carry, and volts lost in thin wires.
- **Safe habits:** never USB and a second supply on the board together, a capacitor at the hungry parts, a speaker without ground.
- **Motors:** power taken from a board pin, a missing driver, grounds that are not joined.
- **Voltage:** parts that answer with 5 V to a 3.3 V pin.
- **Pins:** used twice, taken by the memory, input only, start-up pins, USB pins, ADC2 with Wi-Fi, pins that the usual boards do not bring out.
- **First switch-on:** the order that breaks the least.

Then it gives you:

- **Pins**, chosen for you if you like.
- **A 3D bench** to turn and zoom: parts at their size, every wire on its pin. Press a part to see its wires, its current and what it should do when it works.
- **A drawing** with every signal wire; a wire that is wrong turns red and dashed.
- **A list of every wire**, power and ground too, with where it goes.
- **An Arduino test program for your robot.** One part at a time, moving parts last, no extra library.
- **Your own program, running on the page.** A pretend ESP32 reads your Arduino code (and your own `.h` files), with the wires of your design. Screens show their picture, servos and motors turn in 3D, sensors get sliders, there is a serial monitor and sound. It names mistakes with their line, and says when the program and the wires do not fit: SDA and SCL swapped, a servo pushed past its end, a microphone read with the wrong setting, text on an OLED without a colour, a part the program never uses. The web page your robot serves runs inside a closed box on this page, with its scripts, web sockets, live events and camera stream. The pretend microphone can hear your own microphone or a sound file, and the pretend camera can see your own camera or a picture; both stay on your device. With a microphone in the design there is an example that measures loudness, pitch and pace of a voice.
- **Any Arduino library.** The page knows the names of all 10,795 libraries of the Arduino library manager. Press a button and it fetches the real code of the ones your program names, with the libraries those need, and runs it on the pretend board. You can also open a library's own example, or a ZIP of your own. Not every library runs, see below.
- **A feeling kit.** One button puts a pulse sensor, a skin sensor and a microphone on your robot and writes the program for them. It compares you with your own quiet times and says how worked up you are against that, and it remembers the words you teach it. It does not read minds, see below.
- **Building together.** You send your friend one link, and from then on both see every change. Neither sees the other's internet address. The changes go through free public relays (MQTT: EMQX, HiveMQ, and shiftr.io on the ordinary web port 443 for strict networks), locked in your browser first (AES-GCM); the key stands only in the link, in the part a browser never sends. The relays see that your address sends something, not what. When a network closes every road, you can save the robot as a file and send that. `net-test.js` tries it on roads that hang, stay silent, lose letters, crawl or show a login page.
- **Five looks**, also a dark one.

"Copy the link" puts the whole robot in the link, so a friend can look at it. Nothing is sent to a server, with two exceptions: while you build together (see above), and when you press the button that fetches a library. It then comes from Arduino's own server (downloads.arduino.cc), which sees your address and the name of the library, never your program.

Boards: ESP32, ESP32-S3, ESP32-C3. 1,350 parts in two groups. **1,285 real boards** (Adafruit and others) with their true size, picture and pin names: you say which pins you connect; they do not act in the program. **65 parts that also run in the program**: servos (also the turning kind, and on a PCA9685), a stepper, gear motors and five drivers, screens (OLED, LCD, LED field, three colour screens), LEDs, distance, tilt, line, light, soil, gas, warmth, colour, touch, weight, pulse, skin and current sensors, GPS, clock, joystick, knobs, buttons, three microphones, a voice command sensor, a presence radar, speaker amp, buzzer, relay, and any part you describe yourself. Motors can have a second supply.

## What it cannot do

It cannot see your real wires, and it does not prove that a robot is safe. It has not been compared with measurements on real robots yet. 

The pretend board is a careful imitation, not the chip. It knows the common Arduino commands and these libraries: Wire, ESP_I2S, Adafruit GFX, SSD1306, SH110X, NeoPixel and PWMServoDriver, U8g2, ESP32Servo, LiquidCrystal_I2C, DHT, VL53L0X, MPU6050 (Adafruit), NewPing, Stepper, HX711, Ticker, WiFi, WebServer, HTTPClient, PubSubClient (MQTT), ESP-NOW, ArduinoJson, LittleFS, SPIFFS, Preferences, EEPROM, the clock from the internet, BluetoothSerial, deep sleep and FreeRTOS tasks. Newer and less tried: colour screens (Adafruit ST7789, ST7735, ILI9341 and TFT_eSPI), BLE as a server (the page plays the phone; `BLEDevice.h` needs version 3 of the ESP32 boards package, version 4 has another library), ESPAsyncWebServer, FastLED, AccelStepper, RTClib, TinyGPSPlus, Bounce2, LedControl, BH1750, Adafruit BME280, SHT31 and MLX90614, `esp_camera`, `esp_http_server` (the usual camera example), WebSocketsServer, WebSocketsClient, AsyncWebSocket, AsyncEventSource, WiFiServer, arduinoFFT, NTPClient, ESP32Encoder and DFRobot_DF2301Q. It reads templates, operators, unions and the usual parts of the standard library (`std::vector`, `map`, `array`, `string`, `function`, `sort` ...). There is no second board and no broker in it: MQTT gives your own messages back, ESP-NOW only sends into the air. A web socket the program opens itself only gives its own messages back. Pages that load scripts from the internet do not get them here. No BLE as a client, and it says so when a program needs what it does not have. It never goes on the internet: you write what a web address answers. 

**Libraries from the list** run from their real source, and that does not always work. We tried the examples that came with them: of 191 well-known libraries 129 ran at least one, of 128 picked by chance 79. Those two groups also showed us what to repair, so they look a little too good: of 89 others that the page had never seen, 42 ran at the first try. The rest need another chip, an older ESP32 core, or C++ that the page cannot read yet; it then names the place. "Runs" means without an error, not that every number was checked. A sensor that the page does not know only answers that it is there.

**The feeling kit** guesses, it does not know. A fast pulse can be joy, fear, anger or the stairs, so it only says "calm", "more worked up" or "I cannot tell", and asks you for the word. The voice half was measured on 238 recordings of 20 Bangla speakers ([SUBESCO](https://zenodo.org/records/4526477), CC BY 4.0, actors who play a feeling): it dared an answer for 182 of them, and 88 % of those were right. Always saying "lively" would have given 66 %. The numbers were tuned on the same recordings; on speakers it had not been tuned on it was about the same. It is weak with sadness, which it often takes for lively. Four words taught once each were found again in 59 % of the tries (by chance 25 %). Played feelings are easier than real ones. The pulse and skin half was measured on wrist watch records of 33 volunteers at rest and under stress, sums and arguing ([PhysioNet](https://doi.org/10.13026/he0v-tf17), ODC-BY 1.0), every five seconds, always on the half of the people it had not learned from. Under stress it said "more worked up" in 64 % of the moments, wrongly "calm" in 7 %, and could not tell in the rest. At rest it said "calm" in 51 % and wrongly "worked up" in 11 %. The pulse alone finds much less than pulse and skin together. That was a watch: the parts themselves have not been on people yet. `measure-body.js` repeats it (with the final numbers, learned from all 33). It is not a medical device or a lie detector: use it for yourself, or with a yes from the other person. `measure-voice.js` repeats the voice measurement.

Timing below a thousandth of a second, radio, heat and bad solder joints are not in it. For some I2C sensors it only answers that they are there. Its reading of C++ is compared with a real compiler on random programs (`cpp-compare.js`). [BenchTwin](https://benchtwin.com) has many more parts.

Current numbers are cautious starting values, and the page says for each one what it rests on. Of the 1,285 boards in the big list, 59 have a number read in the data sheet of the chip's maker, 64 the number of the shop page of the board, 29 are lights that were counted, 143 draw nothing themselves, 983 have the usual value of their chip (written from knowledge, not looked up), and 7 nameless ones (any motor, any servo) are only a guess for their kind. The table is in `make-currents.js`; corrections with a link to a data sheet are welcome. Sellers disagree (an SG90 servo is listed with 360 to 750 mA when blocked), so trust the sheet of your own part more.

Other good tools for one half of the job: [wiring checker](https://roboticsengineering.in/wiring-checker/) (pins, also Uno and Pico) and [power budget planner](https://robotsfirst.org/tool/power-budget) (more boards and batteries). If you only need a pin map, [Espressif's own pinout reference](https://developer.espressif.com/blog/2026/08/esp32pin-pinout-reference/) knows more chips and more functions.

## For AIs

[robotready-skill.zip](robotready-skill.zip) is a skill (a `SKILL.md` with a small program). An AI that has it checks pins and power with the files of this page instead of guessing. You install it once; afterwards you just describe your robot, and the AI takes the skill by itself.

| Where | How |
|---|---|
| Claude (web, desktop, phone) | Switch on code execution in Settings, Capabilities. Then upload the ZIP in [your skills list](https://claude.ai/customize/skills). Free plan too. [Guide](https://support.claude.com/en/articles/12512180-use-skills-in-claude) |
| Claude Code | Unpack into `~/.claude/skills/`, so that `~/.claude/skills/robotready/SKILL.md` exists. [Guide](https://code.claude.com/docs/en/skills) |
| Codex | Unpack into `~/.agents/skills/`, so that `~/.agents/skills/robotready/SKILL.md` exists (its own installer uses `~/.codex/skills/`, which works too). [Guide](https://learn.chatgpt.com/docs/build-skills) |
| ChatGPT | Where your plan shows Skills: Create, Upload from your computer. [Guide](https://help.openai.com/en/articles/20001066-skills) |
| Any other AI | Unpack it and give the AI the file `SKILL.md`. Without a terminal it can still make a link to this page. |

In Claude Code and Codex you can also give the link of the ZIP and say: "install this skill". Look at what a skill contains before you install it, this one too. In a terminal it also works without an AI: `node robotready.js`, Node 18 or newer. Changed a rule? `node make-skill.js` packs it again; a test compares the ZIP with the page.

## Where the rules come from

Size, pins and pictures of the 1,285 boards: [Adafruit Fritzing Library](https://github.com/adafruit/Fritzing-Library) and [Fritzing parts](https://github.com/fritzing/fritzing-parts), changed for this page, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/); `shelf.json` and the folder `shelf` stay under that licence. I2C addresses: [Adafruit's list](https://github.com/adafruit/I2C_Addresses) (MIT). `libraries.txt` holds only names, versions and header files from the [Arduino library index](https://downloads.arduino.cc/libraries/library_index.json) (`make-libraries.js` writes it); every library keeps its own licence and is not part of this repository.

Pins: ESP-IDF GPIO pages for [ESP32](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html), [S3](https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/gpio.html) and [C3](https://docs.espressif.com/projects/esp-idf/en/stable/esp32c3/api-reference/peripherals/gpio.html), and the chip datasheets for start-up pins.

## Help

A wrong number, or a part you miss? Open an issue with a link to its data sheet. Parts are one line each in `check.js` and `parts.js`. After a change run `node test.js` (rules, 3000 made-up robots) and `node run-test.js` (the pretend board, building together), `node net-test.js` (bad networks), `node lib-test.js` (fetching libraries), `node browser-test.js` and `node live-test.js` (a pretend visitor; needs `playwright-core` and Chrome).

Built with the help of AI (Claude) and tested by a program and in a browser.

## বাংলায়

ESP32 দিয়ে রোবট বানাচ্ছেন? চালু করার আগে [এই পাতাটা](https://tirbik-apps.github.io/RobotReady/) খুলে বোর্ড, সাপ্লাই আর পার্টস বেছে নিন। বিদ্যুৎ কম পড়বে কি না, মোটরের তার ঠিক আছে কি না, কোন পিন ব্যবহার করা যাবে না, সব একসাথে বলে দেবে। সাথে দেবে রোবটের তারের ছবি, কোন তার কোথায় যাবে তার তালিকা, আর পার্ট ধরে ধরে পরীক্ষার Arduino প্রোগ্রাম। Arduino প্রোগ্রাম পাতাতেই চালিয়ে দেখা যায়, 3D রোবট সেই প্রোগ্রাম মেনে নড়ে। Arduino-র ১০,৭৯৫টা লাইব্রেরির যেকোনোটা এক বোতামে এনে চালিয়ে দেখা যায় (সব চলে না, না চললে কারণ বলে)। অনুভূতি বোঝার একটা কিটও আছে: নাড়ি, ত্বক আর গলা মেপে বলে আপনি নিজের শান্ত অবস্থার চেয়ে কতটা উত্তেজিত; মন পড়তে পারে না। বন্ধুকে একটা লিংক পাঠিয়ে দুজন একসাথেও বানানো যায়, কেউ কারও ইন্টারনেট ঠিকানা দেখে না। AI-দের জন্য আলাদা skill ফাইলও আছে। উপরের বোতামে বাংলা হয়। এটা শুধু হিসাব মেলায়, আসল তার দেখতে পায় না।

MIT license, except `shelf.json` and `shelf/` (CC BY-SA 3.0, see above).
