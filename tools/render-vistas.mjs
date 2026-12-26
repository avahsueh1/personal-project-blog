// Capture the same destination canvas used for the animation at its resting pose.
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  for (const script of ['fjord', 'scene']) {
    await page.addScriptTag({ path: 'assets/orbit/' + script + '.js' });
  }
  for (const destination of ['projects', 'experience', 'gallery', 'resume']) {
    for (const mobile of [false, true]) {
      const data = await page.evaluate(({ destination, mobile }) => {
        const canvas = document.createElement('canvas');
        canvas.width = mobile ? 780 : 1920;
        canvas.height = mobile ? 560 : 448;
        const draw = window.createOrbitScene(canvas, destination);
        if (!draw) throw Error('WebGL 2 is required to render the landscape.');
        draw(3.6, 0, 0, mobile ? 390 : 1440, mobile ? 280 : 336);
        return canvas.toDataURL('image/webp', .91).split(',')[1];
      }, { destination, mobile });
      const name = destination + (mobile ? '-mobile' : '');
      await writeFile('assets/orbit/' + name + '.webp', Buffer.from(data, 'base64'));
    }
  }
} finally {
  await browser.close();
}
