# BMI Calculator

Open [index.html](index.html) in a browser. The calculator runs locally with plain HTML, CSS and JavaScript. It requires no package installation, build step, web server or external assets.

The calculator and About BMI appear together on one scrolling page. The links `#calculator` and `#about` jump to each section.

The calculator opens with 65 kg, 165 cm, and the Asia-Pacific standard selected, showing a BMI of 23.9. Reset restores these defaults.

Type your weight in kilograms and height in centimetres, or use the slider under each field. With the slider focused, use the arrow keys to adjust by 0.1 kg or 0.1 cm.

Drag right to increase or left to decrease. The first 24 pixels of horizontal movement from where you press are neutral. Beyond that, the value keeps changing while you hold the slider. Pull farther to adjust faster. Move back into the neutral area or release to stop at the current value. If a field is empty, its slider starts from the default measurement.

The horizontal scale uses the same 10–40 BMI axis for both standards. Switching standards moves the category boundaries while the marker stays at your unrounded BMI. Outside the displayed interval, the marker points outward and the numerical reading still shows your BMI.

Your BMI, category, and normal weight range update as you type or drag. The calculator uses your unrounded BMI to determine the category. Measurements stay in the browser.

Tap a standard, drag the selector, or use the arrow keys to switch standards. The comparison table always shows both WHO and Asia-Pacific results and updates with your measurements. **About BMI** contains the category table and expandable notes on the calculation, ranges, and limitations.

## Publish on GitHub Pages

1. Push the project to the `master` branch with `index.html` and `.nojekyll` in the repository root.
2. In **Settings --> Pages --> Build and deployment**, set **Source** to **Deploy from a branch**.
3. Select **master** and **/(root)**, then click **Save**.

GitHub Pages publishes future pushes to `master` automatically. All local links are relative, so no repository name or base URL needs to be configured. See [GitHub's Pages guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-from-a-branch).
