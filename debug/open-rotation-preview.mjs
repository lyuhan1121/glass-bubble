import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const show = process.argv.includes('--show');
const browser = await chromium.launch({
  channel: 'msedge',
  headless: !show,
  args: ['--use-angle=d3d11'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
try {
  await page.goto(
    'http://127.0.0.1:4173/rust-preview.html?view=city&seed=72&update=20261105-stable-rotation',
  );
  await page.waitForFunction(
    () => window.windDiver?.arrays?.[0]?.length > 0,
    {},
    { timeout: 90000 },
  );
  await page.getByRole('button', { name: '從 300 隻開始模擬', exact: true }).press('Enter');
  await page.waitForFunction(
    () =>
      windDiver.arrays[0].length === 300 * 32 &&
      !document.getElementById('startPopulation300').disabled,
  );
  await page.locator('#pause').click();
  await page.evaluate(async () => {
    for (let i = 0; i < 12; i++) await windDiver.rust.advance(5);
  });
  await page.locator('#landView').click();
  await page.evaluate(() => {
    windDiver.camera.position.set(4, 7.5, 20);
    windDiver.controls.target.set(2, 6, 0);
    windDiver.controls.update();
  });
  await page.locator('#pause').click();
  const recording = await page.evaluate(async () => {
    const stream = windDiver.renderer.domElement.captureStream(30),
      chunks = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp8',
      videoBitsPerSecond: 4000000,
    });
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    const stopped = new Promise((resolve) => (recorder.onstop = resolve));
    recorder.start();
    await new Promise((resolve) => setTimeout(resolve, 6000));
    recorder.stop();
    await stopped;
    const blob = new Blob(chunks, { type: 'video/webm' });
    stream.getTracks().forEach((track) => track.stop());
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(blob);
    });
  });
  await mkdir('debug/artifacts', { recursive: true });
  await writeFile('debug/artifacts/rotation-fixed.webm', Buffer.from(recording, 'base64'));
  await page.screenshot({ path: 'debug/artifacts/rotation-fixed.png' });
  console.log('Opened live 300-animal scene and saved six seconds of actual updated animation.');
  if (show) await new Promise((resolve) => browser.on('disconnected', resolve));
} finally {
  await browser.close();
}
