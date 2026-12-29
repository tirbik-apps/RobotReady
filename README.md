# RobotReady

Check an ESP32 robot on paper before you switch it on. One page, English and Bangla, works offline, no account.

**Open `index.html` in a browser.** That is all.

You choose the board, the power supply and the parts. RobotReady then looks at everything together:

- **Power:** resting, usual and worst-moment current against what the supply gives, and hours on a battery.
- **Motors:** power taken from a board pin, a missing driver, grounds that are not joined.
- **Voltage:** parts that answer with 5 V to a 3.3 V pin.
- **Pins:** used twice, taken by the memory, input only, start-up pins, USB pins, ADC2 with Wi-Fi.
- **First switch-on:** the order that breaks the least.

It can also choose the pins for you. "Copy the link" puts the whole robot in the link, so a friend can look at it. Nothing is sent to a server.

Boards: ESP32, ESP32-S3, ESP32-C3. Parts: small servos, gear motors, two drivers, OLED, microphone, speaker amp, distance and line sensors, LEDs, buttons.

## What it cannot do

It cannot see your real wires, and it does not prove that a robot is safe. It has not been compared with measurements on real robots yet. Current numbers are cautious starting values: sellers disagree (an SG90 servo is listed with 360 to 750 mA when blocked), so trust the sheet of your own part more.

If you only need a pin map, [Espressif's own pinout reference](https://developer.espressif.com/blog/2026/08/esp32pin-pinout-reference/) knows more chips and more functions.

## Where the rules come from

Pins: ESP-IDF GPIO pages for [ESP32](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html), [S3](https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/gpio.html) and [C3](https://docs.espressif.com/projects/esp-idf/en/stable/esp32c3/api-reference/peripherals/gpio.html), and the chip datasheets for start-up pins.

## Help

A wrong number, or a part you miss? Open an issue with a link to its data sheet. Parts are one line each in `check.js`. Run `node test.js` after a change.

Built with the help of AI (Claude) and tested by a program and in a browser.

## বাংলায়

ESP32 দিয়ে রোবট বানাচ্ছেন? চালু করার আগে `index.html` খুলে বোর্ড, সাপ্লাই আর পার্টস বেছে নিন। বিদ্যুৎ কম পড়বে কি না, মোটরের তার ঠিক আছে কি না, কোন পিন ব্যবহার করা যাবে না, সব একসাথে বলে দেবে। উপরের বোতামে বাংলা হয়। এটা শুধু হিসাব মেলায়, আসল তার দেখতে পায় না।

MIT license.
