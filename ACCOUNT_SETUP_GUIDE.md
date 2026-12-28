# Public Alpha 10.2 / DevLab v0.12.38

## Installation
This is a cumulative patch from Public Alpha 10 / DevLab 0.12.36, including the 10.1 / 0.12.37 upgrade analytics changes. Extract over the corresponding existing folder and replace matching application files. Back up the private saves directory before patching. The public deployment path must stay the same to retain browser-local saves. No saves or browser distribution are included.

## Named account settings
- In Power Analyzer, Account progression → Save / update named setup; give the setup a unique name.
- In Squad Builder, Leader profile → Saved account setup; selecting one applies it to the current theory team. Use Save / update named account to save changes under the same or a new name.
- Upgrade Costs and Colossal Ruins provide an optional named account selector: Apply imports the leader level only. All the calculations still work manually.
- The private damage calculator can apply or save a named setup on either side. Captured account choices are also available in the private app; existing captured or owned teams remain locked.
- Named account settings include leader level, research, and selected Connections. Applying is a copy, not a live link; changing a profile cannot silently alter historical saved teams. Reapply it to an existing squad to update the snapshot. Profiles are stored with the existing workspace, not with an online account or a separate cookie.
- When editing a previously captured research value, the corresponding captured override is removed and the manual level is used.
- Research displays localized research names first, with building and affected stats as supporting information.
- Bear Beatdown already exists in the source catalog. Older theory account snapshots merge missing catalog definitions without enabling them automatically. Search by connection name or member in upgrade costs, Power Analyzer, and Squad Builder. No unverified relationship definition has been invented.

## Browser testing
Chrome for Testing 159.0.8154.112 for Linux was supplied and its version command worked; a headless launch in the assistant environment was blocked by the environment's process/socket restrictions. Syntax, unit tests, DOM-double analytics, workspace revision tests and the public builder were tested, but real desktop/mobile rendering is not verified here.
The following script is included in the private patch and also in the public patch under integration_tests. Run on a machine with Python and Playwright. It tests a desktop viewport (1440x1000) and mobile viewport (390x844 with touch), saves browser screenshots, and reports page overflow. Private edition uses temporary saves and needs local port 8765 free. Public edition uses isolated browser contexts. The browser test itself has not been executed successfully in the assistant environment.

Windows PowerShell, from the parent containing ParaPublic:
```powershell
py -m pip install playwright
py -m playwright install chromium
py .\ParaPublic\integration_tests\browser_account_analytics_v01238.py --root .\ParaPublic
```
For private:
```powershell
py .\ParanoizeDevLab\integration_tests\browser_account_analytics_v01238.py --root .\ParanoizeDevLab
```
To use an existing Chrome installation, append `--chrome "C:\Program Files\Google\Chrome\Application\chrome.exe"` (adjust path).
On Linux, append `--chrome /path/to/chrome-linux64/chrome` or omit it for Playwright's installed Chromium.
