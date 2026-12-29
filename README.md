# RobotReady

Check an ESP32 robot on paper before you switch it on: power, motors, wires and pins **together**, in English and Bangla.

![The page: a drawing of the robot with every signal wire, below it the parts and what to check](docs/page.png)

## Use it

**[Open RobotReady](https://tirbik-apps.github.io/RobotReady/)** on a phone or computer. No account, nothing to install. It is always the newest version, and after the first visit it also opens without internet.

To keep your own copy: the green **Code** button, **Download ZIP**, unpack, open `index.html`.

You choose the board, the power supply and the parts. RobotReady then looks at everything together:

- **Power:** resting, usual and worst-moment current against what the supply gives, and hours on a battery.
- **Motors:** power taken from a board pin, a missing driver, grounds that are not joined.
- **Voltage:** parts that answer with 5 V to a 3.3 V pin.
- **Pins:** used twice, taken by the memory, input only, start-up pins, USB pins, ADC2 with Wi-Fi.
- **First switch-on:** the order that breaks the least.

Then it gives you:

- **Pins**, chosen for you if you like.
- **A drawing** with every signal wire; a wire that is wrong turns red and dashed.
- **A list of every wire**, power and ground too, with where it goes.
- **An Arduino test program for your robot.** One part at a time, moving parts last, no extra library.

"Copy the link" puts the whole robot in the link, so a friend can look at it. Nothing is sent to a server.

Boards: ESP32, ESP32-S3, ESP32-C3. Parts: servos, gear motors, two motor drivers, OLED, tilt, distance and line sensors, microphone, speaker amp, buzzer, relay, LEDs, buttons, and any part you describe yourself. Motors can have a second supply.

## What it cannot do

It cannot see your real wires, and it does not prove that a robot is safe. It has not been compared with measurements on real robots yet. Current numbers are cautious starting values: sellers disagree (an SG90 servo is listed with 360 to 750 mA when blocked), so trust the sheet of your own part more.

Other good tools for one half of the job: [wiring checker](https://roboticsengineering.in/wiring-checker/) (pins, also Uno and Pico) and [power budget planner](https://robotsfirst.org/tool/power-budget) (more boards and batteries). If you only need a pin map, [Espressif's own pinout reference](https://developer.espressif.com/blog/2026/08/esp32pin-pinout-reference/) knows more chips and more functions.

## Where the rules come from

Pins: ESP-IDF GPIO pages for [ESP32](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html), [S3](https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/gpio.html) and [C3](https://docs.espressif.com/projects/esp-idf/en/stable/esp32c3/api-reference/peripherals/gpio.html), and the chip datasheets for start-up pins.

## Help

A wrong number, or a part you miss? Open an issue with a link to its data sheet. Parts are one line each in `check.js`. After a change run `node test.js` (rules, 3000 made-up robots) and `node browser-test.js` (a pretend visitor; needs `playwright-core` and Chrome).

Built with the help of AI (Claude) and tested by a program and in a browser.

## বাংলায়

ESP32 দিয়ে রোবট বানাচ্ছেন? চালু করার আগে [এই পাতাটা](https://tirbik-apps.github.io/RobotReady/) খুলে বোর্ড, সাপ্লাই আর পার্টস বেছে নিন। বিদ্যুৎ কম পড়বে কি না, মোটরের তার ঠিক আছে কি না, কোন পিন ব্যবহার করা যাবে না, সব একসাথে বলে দেবে। সাথে দেবে রোবটের তারের ছবি, কোন তার কোথায় যাবে তার তালিকা, আর পার্ট ধরে ধরে পরীক্ষার Arduino প্রোগ্রাম। উপরের বোতামে বাংলা হয়। এটা শুধু হিসাব মেলায়, আসল তার দেখতে পায় না।

MIT license.
