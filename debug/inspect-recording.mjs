import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
const clip = process.argv[2] ?? 'user-latest-recording';
const directory = process.argv[2]
  ? `debug/artifacts/${clip}-frames`
  : 'debug/artifacts/recording-frames';
try {
  await page.route('**/clip-inspect.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<html><body></body></html>' }),
  );
  await page.goto('http://127.0.0.1:4173/clip-inspect.html');
  const result = await page.evaluate(async (source) => {
    const video = document.createElement('video');
    video.muted = true;
    video.preload = 'auto';
    video.src = source;
    document.body.replaceChildren(video);
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = () => reject(Error('Video decode failed'));
    });
    const width = video.videoWidth,
      height = video.videoHeight,
      duration = video.duration;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    const frames = [];
    await video.play();
    for (let i = 0; i < 12; i++) {
      const time = Math.max(0.001, Math.min(duration - 0.05, (i * duration) / 12));
      await new Promise((resolve) => {
        const frame = (_, metadata) => {
          if (metadata.mediaTime >= time) resolve();
          else video.requestVideoFrameCallback(frame);
        };
        video.requestVideoFrameCallback(frame);
      });
      context.drawImage(video, 0, 0);
      frames.push({ time, png: canvas.toDataURL('image/png').split(',')[1] });
    }
    return { width, height, duration, frames };
  }, `/debug/artifacts/${clip}.mp4`);
  await mkdir(directory, { recursive: true });
  for (const [index, frame] of result.frames.entries())
    await writeFile(`${directory}/${index}.png`, Buffer.from(frame.png, 'base64'));
  await writeFile(
    directory + '/metadata.json',
    JSON.stringify(
      {
        ...result,
        frames: result.frames.map(({ time }, index) => ({ time, path: index + '.png' })),
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({ width: result.width, height: result.height, duration: result.duration }),
  );
} finally {
  await browser.close();
}
