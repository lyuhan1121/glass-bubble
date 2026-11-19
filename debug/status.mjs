import { updateReport, labels } from './tracker.mjs';
const report = await updateReport();
for (const issue of report.issues)
  console.log(`${labels[issue.status]} ${issue.id} ${issue.title}`);
