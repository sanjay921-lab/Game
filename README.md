# BLIND SPOT: OVERDRIVE · Multiplayer

A four player version of the Three.js canyon chase. The host runs the chase simulation. A Node.js and Socket.IO server assigns seats, forwards role inputs, and relays the host's snapshots to the other devices. Each player has a distinct role and the existing 3D highway, car, runner, explosions, HUD and procedural audio.

## Run a room on one Wi-Fi network

1. Install Node.js 20 or newer on the host computer.
2. Extract this project. In File Explorer, open the extracted folder, click the address bar, type `powershell`, and press Enter.
3. Run these commands. The install needs internet access.

   ```powershell
   npm.cmd install
   npm.cmd start
   ```

4. Keep that PowerShell window open. On the same computer visit http://localhost:3000.
5. Enter your name and click **Create room**. The host can choose any open character. Share the four-letter code with up to three people on the same Wi-Fi.
6. Other players visit `http://HOST_IPV4:3000`, enter their name and the code, click **Join room**, and choose an open character.
7. Choose Driver, Navigator, Roof gunner, or Runner in the character cards. Each choice gets its own camera view. Start when all four seats are filled, or turn on **Fill empty seats with bots** to fill vacancies.

To find the host IPv4 address, open another PowerShell window and run `ipconfig`. Find the IPv4 Address under the active Wi-Fi adapter. For example, if it shows `192.168.1.42`, other devices open `http://192.168.1.42:3000`.

If Windows Firewall asks, allow Node.js on **Private networks**. If needed, allow inbound TCP port 3000 on the Private profile. Guest Wi-Fi may prevent connected devices from talking to one another. Try a hotspot that allows local traffic.

For solo practice, create a room, choose any character, select **Fill empty seats with bots**, then start. Bots take the other roles.

## Roles and controls

| Role | Controls | Job |
|---|---|---|
| Driver | Cockpit view. A/D or left/right arrows. S or down to brake. Space to boost. | Steer the shared muscle car through the canyon. |
| Navigator | Passenger view. Click or tap LEFT, RIGHT, BRAKE, BOOST or CLEAR. | Call the next move as hazards approach. |
| Roof gunner | Roof view. Aim with the mouse and hold left click. On phones, hold FIRE. | Track the runner, shoot, and manage cannon heat. |
| Runner | Runner view facing back at the car. A/D or left/right to dodge. Q mocks the crew. W jumps. | Control the Taunter ahead of the car. |

The chase lasts two minutes. The host's browser performs the shared simulation, so leave the host tab open during play. If the Driver disconnects, the server ends the chase. Restart the Node server only between sessions because rooms are held in memory.

## Use a hosted web page with a separate game server

Sites hosts the web page, while the multiplayer room service needs a Node.js host such as Render. Deploy this project as a Node web service with `npm install` and `npm start`, then copy its HTTPS URL. Open the game page, paste that address into **Game server address**, and press **Connect**. Leave the field blank when opening the game directly from the Node server on local Wi-Fi. The Socket.IO client is loaded from jsDelivr, so devices need internet access for that file and Three.js.

## Troubleshooting

- If `npm install` reports `ENOTFOUND`, connect the host to working internet and retry the install.
- If another device cannot open the page, verify it uses the host's current Wi-Fi IPv4, port 3000, and the same Wi-Fi network. Check Windows Firewall or try a hotspot.
- If players cannot join, have them use the same room code. Start only becomes available after all four seats are filled.
- Three.js loads from jsDelivr, so every device needs internet access to load the graphics. Socket.IO game traffic remains on the host's local network.
