// Writes how much each shelf part draws, and what that number rests on, into shelf.json. Run it again after changing a line:
//   node make-currents.js            (then: node make-skill.js)
// Grades (field q): m = read in the data sheet of the chip's maker (field w names it) · n = counted: number of lights x one light
// s = the shop page of the board says so · k = the usual value of this chip, written from knowledge, not looked up
// z = draws nothing by itself · c = only a guess for its kind of part
// [resting, usual, worst] in mA. For sensor boards up to 3 mA are added for the little light on the board.
'use strict';
const fs = require('fs'), L = JSON.parse(fs.readFileSync(__dirname + '/shelf.json', 'utf8'));
const ti = n => 'https://www.ti.com/lit/ds/symlink/' + n + '.pdf', st = n => 'https://www.st.com/resource/en/datasheet/' + n + '.pdf';
const chip = (a, b) => [a, +(b + 1).toFixed(1), +(b + 3).toFixed(1)];

// 1. The maker's sheet was opened and read. Chip: [resting, working] or three finished numbers.
const SHEET = [
  [/VL530X|VL53L0X/i, chip(.1, 19), st('vl53l0x')], [/VL53L4CD/i, [.1, 23, 27], st('vl53l4cd')],
  [/INA ?219/i, chip(.1, 1), ti('ina219')], [/INA ?3221/i, chip(.1, .5), ti('ina3221')], [/INA ?260/i, chip(.1, .4), ti('ina260')], [/INA ?237/i, chip(.1, .8), ti('ina237')], [/INA ?169/i, [.1, .1, 1], ti('ina169')],
  [/ADS1015/i, chip(.1, .3), ti('ads1015')], [/ADS1115/i, chip(.1, .3), ti('ads1115')], [/ADS122C04/i, chip(.1, .5), ti('ads122c04')], [/ADS7830/i, chip(.1, .9), ti('ads7830')], [/DAC7578/i, chip(.1, 1.2), ti('dac7578')],
  [/HDC1008/i, chip(.1, .2), ti('hdc1008')], [/HDC3021/i, chip(.1, .1), ti('hdc3021')], [/TMP117/i, chip(.1, .2), ti('tmp117')], [/TMP119/i, chip(.1, .2), ti('tmp119')], [/TMP006/i, chip(.1, .3), ti('tmp006')],
  [/TMAG5273/i, chip(.1, 2.3), ti('tmag5273')], [/OPT4048/i, chip(.1, .1), ti('opt4048')], [/TCA8418/i, chip(.1, .2), ti('tca8418')], [/TSC2007/i, chip(.1, .4), ti('tsc2007')],
  [/TCA4307/i, [2.5, 3.5, 7.5], ti('tca4307')], [/TPL5110/i, [.1, .1, 1], ti('tpl5110')], [/TPL5111/i, [.1, .1, 1], ti('tpl5111')],
  [/PCM510/i, [1, 25, 34], ti('pcm5102a')], [/PCM5122/i, [1, 37, 45], ti('pcm5122')], [/^(NE)?555 Timer|555 PWM/i, [3, 5, 15], ti('ne555')],
  [/LSM6DSOX (\+|\+ )?LIS3MDL|LIS3MDL ?\+ ?LSM6DSOX/i, chip(.1, .9), st('lsm6dsox')], [/LSM6DS3TR-C/i, chip(.1, 1.2), st('lsm6ds3tr-c')], [/LSM6DSO32/i, chip(.1, .6), st('lsm6dso32')], [/LSM6DSOX/i, chip(.1, .6), st('lsm6dsox')],
  [/LSM9DS0/i, chip(.1, 6.5), st('lsm9ds0')], [/LIS2MDL/i, chip(.1, .3), st('lis2mdl')], [/LIS3MDL/i, chip(.1, .3), st('lis3mdl')], [/LIS3DH/i, chip(.1, .2), st('lis3dh')], [/LSM303AGR/i, chip(.1, .4), st('lsm303agr')],
  [/LPS28/i, chip(.1, .1), st('lps28dfw')], [/LPS35HW/i, chip(.1, .1), st('lps35hw')],
];
// 1b. The shop page of the board gives the number (29 Dec 2026); the worst case is still rounded up by us.
const SHOP = [
  [/1\.27.*OLED/i, [2, 30, 60]], [/OLED Color 0\.96/i, [2, 25, 50]], [/OLED Color 1\.5/i, [2, 30, 60]], [/128x32.*OLED|OLED Monochrome 0\.91|OLED Monochrome 128x32/i, [1, 15, 25]], [/Mono 0\.96in|128x64 0\.96/i, [1, 20, 30]], [/1\.12in 128x128/i, [1, 35, 45]], [/OLED Monochrome (1\.3in|128x64 1\.3)/i, [1, 25, 35]],
  [/1\.44 inch TFT/i, [5, 25, 40]], [/1\.8 inch TFT Shield/i, [5, 100, 200]], [/1\.8" TFT|TFT 1\.8 inch/i, [5, 50, 80]], [/TFT 2\.2 inch|2\.2" TFT/i, [5, 100, 130]], [/TFP401 to/i, [80, 370, 500]], [/RGB 2x16 LCD|^Adafruit RGB LCD Shield/i, [2, 60, 80]], [/Panel Celsius/i, [3, 4, 5]], [/Panel Voltmeter/i, [3, 10, 15]],
  [/(?<!Non-)Latching/i, null], [/(Mini Relay FeatherWing|STEMMA Non-Latching)/i, [1, 50, 70]], [/Vibration Motor/i, [0, 80, 100]], [/USB LiIon\/LiPoly Charger|USB DC Solar LiPo/i, [1, 500, 1000]], [/LiPoly Charger BFF/i, [1, 200, 250]], [/Micro ?Lipo|Mini Lipo/i, [1, 100, 500]], [/bq25185/i, [1, 500, 1000]],
  [/AirLift(?! Lite)/i, [50, 150, 250], /Metro/i], [/PA1010D/i, [5, 30, 40]], [/GPS (FeatherWing|USB|Logger)|Flora GPS|Ultimate GPS/i, [10, 30, 40]], [/IR Remote Transceiver/i, [1, 50, 400]], [/RFM69|Radio FeatherWing/i, [2, 30, 150], /Feather (M0|32u4|RP)/i], [/RFM9x LoRa/i, [2, 30, 120], /Feather (M0|32u4|RP)/i],
  [/MiCS-5524/i, [25, 32, 40]], [/MLX90640/i, [5, 20, 25]], [/PMSA003I/i, [1, 80, 100]], [/JPEG Camera/i, [60, 75, 90]], [/US-100/i, [2, 2, 5]],
];
// 2. Lights are counted: WS2812 and its relatives take 1 mA dark and about 60 mA in full white.
const LAMPS = [[/5x5 NeoPixel/i, 25], [/8x8 (Grid|Matrix)|Matrix 8x8|NeoMatrix/i, 64, /neo|dotstar/i], [/12 NeoPixel Ring|NeoPixel Ring 12/i, 12], [/16 NeoPixel Ring|NeoPixel Ring 16/i, 16], [/24 NeoPixel Ring|NeoPixel 24 Ring/i, 24], [/Quarter 60/i, 15], [/NeoParticle Ring/i, 8], [/NeoPixel Jewel/i, 7], [/NeoPixel Stick/i, 8], [/NeoPixel Shield/i, 40], [/NeoPixel FeatherWing/i, 32], [/DotStar Wing/i, 72], [/FLORA (NeoPixel|RGB Smart)/i, 1], [/NeoPixel JST/i, 1], [/WS2812B RGB Shield/i, 1], [/NeoKey 1x4/i, 4], [/NeoKey BFF/i, 1], [/NeoSlider/i, 4], [/NeoTrellis 4x4/i, 16]];
// 3. The usual value of the chip or module, from knowledge. First match counts.
const KNOWN = [
  [/Super Flux/i, [0, 20, 60]], [/^WeMos D1 Mini$|Witty ESP/i, [20, 80, 350]], [/Matrix Portal|Qualia|Sparkle Motion/i, [40, 100, 500]], [/Itsy Bitsy|HalloWing|Blend Micro|ArduPilot|BLM Badge|NeoTrellis M4|M4SK|EyeLights LED Glasses Driver|pinocc|GoodFET/i, [10, 40, 150]],
  [/12-Channel 16-bit/i, [10, 100, 300]], [/24-Channel 12-bit/i, [10, 180, 450]], [/^Rotoshield|DC\+Stepper|H-Bridge|CRICKIT|Monster Moto|BLDC|Power Driver Shield|8 Channel Solenoid/i, [2, 10, 60]], [/NeoDriver|NeoPixel Driver BFF|Pixel Shifter|FadeCandy|NeoPXL8|NeoRGB|Prop Maker|I2C SPI LCD STEMMA/i, [1, 10, 60]], [/Gear-Reduced Stepper/i, [0, 200, 300]], [/Vibration Motor/i, [0, 75, 120]], [/ADS7128|LM4040|HUSB238|OnOffShim|Bonsai|PWR-SNS|Level Booster/i, [.1, 1, 5]],
  [/^SIM|FONA|GSM|GPRS|Electron$|LTE Extension/i, [20, 200, 2000]], [/^Bluefruit|~?Bluefruit (LE )?(Shield|SPI|UART|Bluetooth|EZ)|nRF8001|Flora Blue|UART BLEFriend|EZ-Link/i, [2, 20, 50]], [/AirLift(?! Lite)/i, [50, 150, 350], /AirLift|Airlift/i, /Metro/i],
  [/CC3000/i, [5, 100, 350]], [/WINC1500/i, [5, 100, 300], null, /Feather M0/i], [/Wiz ?5500|Ethernet FeatherWing/i, [80, 130, 190]], [/WIZ820|Ethernet Shield/i, [90, 150, 230]], [/XBee Pro/i, [55, 60, 300]], [/^XBee(?! USB| Lib)/i, [10, 50, 60]],
  [/NRF24L01/i, [.1, 13, 20]], [/RFM69|Radio FeatherWing/i, [2, 20, 140], null, /Feather (M0|32u4|RP)/i], [/RFM9/i, [2, 15, 130], null, /Feather (M0|32u4|RP)/i], [/RFM12/i, [1, 12, 30]], [/PN532/i, [5, 60, 150]], [/SM130|RFID (USB )?Reader/i, [5, 60, 180]], [/ST25DV/i, chip(.1, .5)], [/Si4713/i, [1, 25, 35]], [/Digital FM Radio/i, [1, 20, 30]],
  [/PA1010D/i, [5, 30, 40]], [/GPS/i, [10, 25, 45], null, /SIM|FONA/i],
  [/IR Remote Receiver|Infrared Receiver|IR Receiver|TSOP|TSSP|TSMP/i, [.5, 1, 4]], [/IR Remote Transceiver|Infrared Emitter|IR LED|Infrared LED/i, [1, 30, 200]],
  [/CAN(-Bus| Bus| Pal)/i, [6, 20, 80], null, /RP2040|M4/i],
  [/DFPlayer|MP3 Trigger/i, [20, 200, 800]], [/Music Maker.*with Amp/i, [15, 300, 1500]], [/Music Maker|VS1053/i, [5, 30, 60]], [/MAX9744/i, [15, 500, 2500]], [/MAX98306|Dual MAX98357|ST2012/i, [3, 400, 1500]], [/MAX98357|I2S Amp|Stemma Speaker|PAM8302|STEMMA Audio Amp/i, [3, 200, 800]], [/TPA2012/i, [5, 400, 1100]], [/TPA2016|Stereo 2\.8W/i, [4, 400, 1300]], [/Audio FX.*Amp/i, [15, 400, 1100]], [/Audio FX/i, [10, 30, 60]], [/UDA1334/i, [2, 10, 20]], [/TLV320DAC/i, [3, 60, 600]],
  [/MEMS Microphone|I2S Mic|ICS43434|PDM Mic|SPW2430|ADMP504|MAX4466|MAX9814|Electret|^Microphone/i, [.5, 1, 4]], [/Piezo Driver/i, [1, 10, 40]], [/Passive Buzzer|Grove Buzz/i, [0, 15, 30]], [/^Loudspeaker/i, [0, 100, 600]],
  [/AD8541|OP482|LM ?358|OP27|OP37|ADTL082|SSM22|AD8495|AD584|AD654|AD8561|AD8210|AD22100|AD22151|AD8226|Comparator/i, [.5, 2, 8]],
  [/VL53L[57]CX/i, [1, 95, 135]], [/VL53L1X|VL53L4CX/i, [.1, 20, 43]], [/VL6180/i, [.1, 3, 25]], [/TMF880/i, [.1, 25, 45]], [/VCNL|APDS|SI1145/i, [.5, 5, 30]],
  [/HC-SR04|Ultrasonic Sensor Module/i, [2, 15, 20]], [/US-100|Maxbotix/i, [2, 3, 8]],
  [/SCD30/i, [5, 19, 78]], [/SCD4/i, [1, 18, 208]], [/STCC4/i, [1, 5, 15]], [/PMSA003|SEN5|SEN6/i, [5, 80, 120]], [/CCS811/i, [2, 30, 35]], [/ENS16/i, [2, 30, 80]], [/SGP30/i, [2, 49, 52]], [/SGP4/i, [1, 4, 8]], [/BME680/i, [.1, 13, 18]], [/MiCS|Gas Sensor/i, [25, 35, 160]],
  [/MLX90640/i, [5, 23, 28]], [/AMG8833/i, [1, 5, 10]], [/MLX906/i, [.5, 2, 5]], [/TMP007|STHS34|LHi958/i, chip(.1, .5)],
  [/OV5640|PiCowbell Camera/i, [20, 140, 250]], [/JPEG Camera/i, [60, 75, 100]],
  [/BNO055|BNO0/i, [1, 13, 17]], [/BNO085/i, [1, 12, 17]], [/L3G|L3GD20/i, chip(1, 6.5)], [/ITG-?3200|IMU Digital Combo|Sensor Stick/i, chip(1, 6.8)], [/MPU|ICM20|ISM330|LSM9DS1|LSM303|LSM6|LSM9|FXOS8700|\bIMU\b/i, chip(1, 4.6)],
  [/ADXL|LIS3|H3LIS|LIS331|MMA8|MSA301|Accelerometer|ADXL326/i, chip(.1, .4)], [/HMC|QMC|MMC5603|MLX9039|TLV493|TLE493|AS5600|Magneto|Compass/i, chip(.1, 6)],
  [/BMP|BME|DPS310|LPS|SPA06|\bMPL|MPRLS|MS8607|Pressure Sensor|Barometer/i, chip(.1, 1.5)],
  [/DHT|AM23|RHT03|AHT|HTU|SHT|Si7021|HTS221|HIH|Humidity|ADT7410|MCP9808|PCT2075|TMP102|TC74|TMP36|TMP01|LM3[45]|DS18B20|Temperature Sensor(?! \(Therm)/i, chip(.1, 1)],
  [/AS7341|AS7262|AS7331|AS7343|TCS34|TCS3430|TCS3448|ADJD|FLORA Color/i, [.2, 5, 25]], [/TSL|BH1750|LTR|VEML|MAX44009|OPT4|ALS|GA1A|TEMT|\bLux\b(?! .*LED)|Light Sensor|GUVA|UV/i, chip(.1, .5)],
  [/HX711|NAU7802|MCP34|MCP3008|MCP960|MAX318|Thermocouple|PCF8591|MCP47|AD5693|GP8403|DS3502|DS1841|DS1809/i, chip(.1, 1.6)],
  [/\bPIR /i, [.1, .1, 3]], [/Soil/i, [1, 5, 15]], [/Reflective Photo/i, [1, 20, 25]], [/MyoWare/i, [5, 9, 14]], [/Trackballer/i, [1, 10, 30]], [/MPR121|CAP1188|AT42QT|Cap ?Sense/i, chip(.1, .5)], [/seesaw|I2C QT Rotary|Quad Rotary|Gamepad|ANO Rotary Encoder to I2C|Navigation Encoder to I2C/i, [2, 10, 60]],
  [/DS1307|DS3231|DS1302|PCF8523|PiRTC|RV-8803|S-35710|Real Time Clock|RTC/i, chip(.1, .3)], [/EEPROM|24LC|11LC|25LC|23LCV|FRAM/i, [.1, 1, 5]], [/SPI Flash|Flash Memory/i, [.1, 10, 25]], [/micro ?SD|SD Card|Adalogger|Datalogger|SD (card|Shield)|OpenLog/i, [1, 40, 200], null, /Feather (32u4|M0|RP)|TFT|OLED|VS1053|Matrix|eInk|Metro/i],
  [/SHARP Memory/i, [.1, .2, 1]], [/eInk|ePaper|E-Paper/i, [.1, 8, 40], null, /ThinkInk|MagTag|Circuit/i], [/3\.5/i, [20, 120, 180], /TFT|Display/i], [/2\.8|2\.4/i, [20, 85, 130], /TFT/i], [/2\.0 inch|2\.2/i, [10, 45, 90], /TFT/i], [/TFT|Round Display|Color LCD/i, [5, 30, 60], null, /40.?pin|TFP401|RA8875|Feather TFT|TFT Feather|Reverse|Gizmo/i], [/TFP401 to|RA8875/i, [80, 400, 900]], [/40-pin TFT Friend/i, [1, 150, 400]],
  [/OLED/i, [1, 15, 35], null, /Color|16-bit/i], [/OLED/i, [2, 40, 100]], [/HT16K33|Backpack|FeatherWing - Blue|Alphanumeric Featherwing|Matrix FeatherWing|Seven-Segment LED|Trellis Mono|~Trellis|^Adafruit Trellis|Grove 4 Digit/i, [1, 60, 160], null, /LCD|LiIon|Lipo/i], [/IS31FL37|CharliePlex/i, [1, 60, 250]], [/EyeLights LED Glasses$/i, [2, 100, 500]], [/2x16 LCD|LCD 16x2|LCD Shield|LCD Backpack|LCD screen/i, [2, 25, 60]], [/Panel (Volt|Am|Cel|Meter)|Digital Panel/i, [5, 15, 30]], [/Sequin/i, [0, 5, 10]], [/^(Red LED|RGB LED|DUO LED|Super Flux|7 Segment Display|LED Dot Matrix|YL-99|Illuminated)/i, [0, 15, 60]], [/dot matrix/i, [0, 80, 160]], [/^Adafruit Pixie|Prolight/i, [1, 350, 1050]],
  [/A4988|TMC2209|DRV ?8825|STSPIN220|EasyDriver|QuadStepper/i, [5, 10, 15]], [/PCA9685|PWM\/Servo|Servo (Driver|Shield|Featherwing)/i, [2, 6, 25]], [/DRV8833|TB6612|DRV8871|L293D|L298|VNH2|Motor Shield|FeatherWing Motor/i, [2, 10, 60]], [/DRV2605/i, [1, 80, 200]], [/Vibration Motor/i, [0, 75, 120]], [/Latching Mini Relay/i, [1, 5, 100]], [/Relay/i, [1, 75, 110]], [/Solenoid Valve|^Solenoid/i, [0, 320, 1100]], [/MOSFET Driver/i, [.1, 1, 5]],
  [/Thermal Printer/i, [30, 1000, 2000]], [/RGB Matrix Shield/i, [1, 10, 50]],
  [/PowerBoost|MiniBoost|TPS61|\bVERTER|Boost Converter|Step-Up/i, [1, 5, 20], null, /TPS61169/i], [/(Lipo|LiIon|LiPoly|Lithium).*(Charger|Charg)|Micro ?Lipo|Mini Lipo|Solar.*(Charger|Charge)|bq25185|LiPoly Charger BFF/i, [1, 100, 1000]], [/Fuel Gauge|INA228|LC709|MAX170/i, chip(.1, .6)], [/Regulator|Low Dropout|Low-Dropout|LM3671|AP3429|MPM3610|TPS62827|LM2574|LM257|LM2596|\bMIC\d|\bXL\d|LD33|LTC3105|ICL7660|ST662|Buck/i, [.1, 5, 15], null, /Bonsai/i], [/Powerswitch|Power Switch|Ideal Diode/i, [.1, .5, 3]],
  [/Level (Shifter|Converter)|Bi-Directional|TXB01|74|'?4050|SN74|^40\d\d|HCF 4067|HEF4094|CD40|Shifter B|QT 5V|ISO1540|LTC43|PCA954|TCA9548|I2C Multiplexer|MCP230|PCF857|AW9523|DS24[18]|Analog Switch|Matrix Switch|TS3USB30|ULN2|Darlington/i, [.1, 1, 6]],
  [/FTDI|FT232|CP210|CH9|USB to|MCP22|Serial Cable|USB Serial|USB TTL|USB Adapter|UPDI|Friend - USB|OBD/i, [5, 15, 30]], [/USB Hub|CH334/i, [10, 30, 100]], [/USB Host/i, [5, 30, 100]], [/Si5351/i, [5, 25, 45]], [/RS-?232/i, [1, 5, 15]], [/ATECC|EMC2101|ATSAMD09|STMPE610|AR1100|TSC2046|CryptoAuth/i, chip(.1, 3)], [/MIDI/i, [1, 5, 15]],
];
// Whole boards: what they take with their own chip only.
const BOARD = [
  [/FONA|GPRS|Electron|LTE|LinkIt/i, [30, 200, 2000]], [/96boards|Udoo|Galileo|EDISON|WeIO|ESP32-P4|linino one|Arduino Yun/i, [200, 500, 1500]], [/PyPortal|MagTag|FunHouse|MEMENTO|MatrixPortal|Fruit Jam/i, [60, 150, 500]], [/WINC1500|AirLift|WICED|Photon|Spark Core|WF32/i, [20, 100, 400]],
  [/ESP8266|NodeMCU/i, [20, 80, 350]], [/ESP32|WiFi LoRa|MEADOW/i, [40, 100, 500]], [/RFM/i, [10, 30, 170]], [/Ethernet|Netduino Plus/i, [100, 160, 260]], [/PyBadge|PyGamer|CLUE|TFT|MacroPad|Dev Edition|Circuit Playground/i, [15, 50, 200]], [/nRF52|LightBlue|blueIOT|Bluefruit/i, [5, 15, 60]],
  [/RP2040|RP2350|KB2040|QT2040|Modified Pico|PiCowbell/i, [10, 30, 110]], [/M7|Teensy|Nucleo|STM32|pyboard|Espruino|mbed|Arch Pro|Due/i, [20, 60, 200]], [/M4/i, [10, 30, 90]], [/M0|Trinkey|QT Py|PyRuler/i, [5, 15, 60]], [/GEMMA|Trinket|ATtiny|atmega\d+$|LilyPad|Pro Mini|Arduino Mini|Boarduino|JeeNode/i, [2, 12, 40]], [/Mega/i, [40, 75, 200]], [/Arduino|Metro|Feather|Seeeduino|32u4|Wiring/i, [20, 45, 150]],
];
// 4. Nothing of its own: wires, sockets, plugs, switches, single parts. What flows through them is the current of the rest.
const NONE = /Resistor$|Capacitor|^Inductor|^Crystal|^Resonator|Diode|Transistor|^Fuse|Antenna|Basic FET|MOSFET$|MBR745|TLP621|PC8\d7|Optocoupler|FRM0|Proto|Doubler|Tripler|JST|Type C (B|Plug|Vert)|Micro USB B|Mini-B|TRRS Jack|Terminal|SWD|5 Port Hub|Switch|Button|Keyswitch|Reed|Potentiometer|Joystick|Thumbstick|Rotary Encoder$|Rotary Encoder with|Navigation Encoder B|Encoder$|Barrel Jack|Coin Cell|Battery Pack|^Battery|LiPoly Battery|Solar Panel|Keypad|Photocell|Flex Resistor|Force Sens|Thermistor|Textile|Photodiode|Nunchuck|TILT|NeoKey (CHOC|MX)|Touch Screen B|Sensor Shield|Dual Base|Battery Shield|Step Switch|Cable Shield|DC Power BFF|S1133|888H|maluska|DIP-Relay/i;
const VAR = /Potentiometer|Joystick|Thumbstick|Photocell|Flex|Force|Thermistor|Textile/i; // a divider: a third of a milliampere
// 5. One part at a time (30 Dec 2026), for what the lists above do not know. What is left as a guess (c) are nameless parts: any motor, any servo, any stepper.
const M = ' (1 m)', ONE = {
  ax976: ['s', [.1, .5, 3]], a6387: ['n', [1, 20, 60]], a1376: ['n', [30, 600, 1800], M], ax952: ['n', [60, 1200, 3600], M], ax270: ['k', [30, 600, 1800], M], ax0: ['k', [5, 640, 1900], M], f2075: ['k', [60, 450, 900], M],
  f877: ['m', [.1, 1.6, 2.5], 'http://www.aosmd.com/res/data_sheets/AOZ3013PI.pdf'], f878: ['k', [.1, 1.6, 2.5]], f727: ['m', [22, 301, 330], 0],
  f462: ['k', [.4, .5, 1]], f1117: ['k', [20, 50, 150]], f903: ['k', [30, 60, 150]], f934: ['k', [5, 30, 100]], f936: ['k', [2, 10, 60]], f935: ['k', [30, 80, 200]], f592: ['k', [40, 120, 400]], f593: ['k', [40, 120, 400]], f583: ['k', [20, 60, 150]], f590: ['k', [10, 20, 80]], f597: ['k', [50, 120, 300]], f595: ['k', [15, 40, 100]], f596: ['k', [10, 30, 80]], f587: ['k', [20, 60, 150]],
  f1021: ['k', [100, 250, 500]], f662: ['k', [50, 100, 200]], f663: ['k', [50, 100, 200]], f940: ['k', [5, 50, 300]], f697: ['k', [200, 250, 500]], f825: ['k', [5, 20, 200]], f828: ['k', [20, 60, 200]], a659: ['k', [20, 40, 150]], f489: ['k', [100, 150, 250]], f886: ['k', [1, 50, 250]], f2079: ['k', [5, 55, 250]],
  a2107: ['k', [10, 30, 60]], f478: ['k', [6, 6, 10]], f551: ['k', [0, 40, 45]], f574: ['k', [1, 60, 200]], f586: ['k', [0, 2, 5]], f609: ['k', [2, 350, 400]], f598: ['k', [1, 5, 20]], f696: ['k', [5, 60, 250]], f874: ['k', [20, 60, 80]], ax969: ['k', [0, 60, 160]], a6580: ['k', [20, 150, 400]], a6354: ['k', [1, 60, 300]], f710: ['k', [20, 200, 600]], f631: ['k', [2, 100, 500]], f483: ['k', [1, 10, 60]],
  a1404: ['k', [10, 250, 1000]], a1449: ['k', [10, 200, 700]], f961: ['k', [5, 20, 45]], a5769: ['k', [3, 200, 800]],
};
const count = {};
for (const r of L) {
  const n = r.n.replace(/Breakout/g, 'B.'), full = r.n; delete r.w; let q = 'c', m = null;
  if (!r.m0) r.m0 = r.m; m = r.m0;
  const lamp = LAMPS.find(x => x[0].test(full) && (!x[2] || x[2].test(full))), sheet = SHEET.find(x => x[0].test(full)), shop = (x => x && x[1] ? x : null)(/adafruit/i.test(r.u) && SHOP.find(x => x[0].test(full) && !(x[2] && x[2].test(full)))), pick = KNOWN.find(x => (x[0].test(n) || x[0].test(full)) && (!x[2] || x[2].test(full)) && !(x[3] && x[3].test(full)));
  if (r.k === 'raw' && pick && /Vibration|Valve|Gear-Reduced/.test(full)) { q = shop ? 's' : 'k'; m = (shop || pick)[1]; }
  if (r.k !== 'raw' && r.k !== 'servo') {
    if (lamp && r.g !== 'boards') { const c = lamp[1]; q = 'n'; m = [c, 20 * c, 60 * c]; r.v = '5'; }
    else if (r.g !== 'boards' && sheet) { q = 'm'; m = sheet[1]; r.w = sheet[2]; }
    else if (r.g !== 'boards' && shop) { q = 's'; m = shop[1]; }
    else if (r.g !== 'boards' && NONE.test(n) && !/seesaw|I2C|Charger|Capacitive|LiPo\b/i.test(full)) { q = 'z'; m = VAR.test(n) ? [.3, .3, 1] : [0, 0, 0]; }
    else if (r.g !== 'boards' && pick) { q = 'k'; m = pick[1]; }
    else if (r.g === 'boards') { const b = BOARD.find(x => x[0].test(full)); if (b) { q = 'k'; m = b[1]; } }
  }
  const one = q === 'c' && ONE[r.id]; if (one) { [q, m] = one; if (q === 'm') r.w = one[2] || r.u; else if (one[2] && !r.n.endsWith(one[2])) r.n += one[2]; }
  if (['f2075', 'f727', 'f609'].includes(r.id)) r.v = ''; // 12 V and more, not 3.3 V
  r.m = m; r.q = q; count[q] = (count[q] || 0) + 1;
}
if (process.argv[2] === 'show') { for (const q of ['m', 's', 'n', 'k', 'z', 'c']) console.log('\n## ' + q + '\n' + L.filter(r => r.q === q && 1).map(r => r.n.replace('Adafruit ', '~').slice(0, 44) + ' ' + r.m.join('/')).join(' | ')); }
else { for (const r of L) delete r.m0; fs.writeFileSync(__dirname + '/shelf.json', JSON.stringify(L)); }
console.log(JSON.stringify(count));
