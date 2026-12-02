import { expect, test } from "./fixtures";

test.use({ serviceWorkers: "block" });

const DOCX_RESUME = "UEsDBAoAAAAIAJsygl15bjPX6AAAAK0BAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbH1QyU7DMBD9FWuuKHHggBCK0wPLETiUDxjZk8SqN3nc0v49Tlt6QIXjzFv1+tXeO7GjzDYGBbdtB4KCjsaGScHn+rV5AMEFg0EXAyk4EMNq6NeHRCyqNrCCuZT0KCXrmTxyGxOFiowxeyz1zJNMqDc4kbzrunupYygUSlMWDxj6Zxpx64p42df3qUcmxyCeTsQlSwGm5KzGUnG5C+ZXSnNOaKvyyOHZJr6pBJBXExbk74Cz7r0Ok60h8YG5vKGvLPkVs5Em6q2vyvZ/mys94zhaTRf94pZy1MRcF/euvSAebfjpL49zD99QSwMECgAAAAAAmzKCXQAAAAAAAAAAAAAAAAYAAABfcmVscy9QSwMECgAAAAgAmzKCXZv9N+qtAAAAKQEAAAsAAABfcmVscy8ucmVsc43POw7CMAwG4KtE3mlaBoRQ0y4IqSsqB7ASN61oHkrCo7cnAwNFDIy2f3+W6/ZpZnanECdnBVRFCYysdGqyWsClP232wGJCq3B2lgQsFKFt6jPNmPJKHCcfWTZsFDCm5A+cRzmSwVg4TzZPBhcMplwGzT3KK2ri27Lc8fBpwNpknRIQOlUB6xdP/9huGCZJRydvhmz6ceIrkWUMmpKAhwuKq3e7yCzwpuarF5sXUEsDBAoAAAAAAJsygl0AAAAAAAAAAAAAAAAFAAAAd29yZC9QSwMECgAAAAgAmzKCXeGSHPSrAAAA5wAAABEAAAB3b3JkL2RvY3VtZW50LnhtbEWOMQ7CMAxFrxJlhxQGhKq2DCBWGEBiDYmBSo1d2YG2tycpA8uz7G89u9qNoVMfYGkJa71aFloBOvItPmt9vRwXW60kWvS2I4RaTyB611RD6cm9A2BUSYBSDrV+xdiXxoh7QbCypB4wZQ/iYGNq+WkGYt8zORBJ/tCZdVFsTLAt6qy8k59y7TM4IzaH0/6mGCTdUo92jG+GyuQgk2fO6wIuntnMg5/H/H9svlBLAQIUAAoAAAAIAJsygl15bjPX6AAAAK0BAAATAAAAAAAAAAAAAAAAAAAAAABbQ29udGVudF9UeXBlc10ueG1sUEsBAhQACgAAAAAAmzKCXQAAAAAAAAAAAAAAAAYAAAAAAAAAAAAQAAAAGQEAAF9yZWxzL1BLAQIUAAoAAAAIAJsygl2b/TfqrQAAACkBAAALAAAAAAAAAAAAAAAAAD0BAABfcmVscy8ucmVsc1BLAQIUAAoAAAAAAJsygl0AAAAAAAAAAAAAAAAFAAAAAAAAAAAAEAAAABMCAAB3b3JkL1BLAQIUAAoAAAAIAJsygl3hkhz0qwAAAOcAAAARAAAAAAAAAAAAAAAAADYCAAB3b3JkL2RvY3VtZW50LnhtbFBLBQYAAAAABQAFACABAAAQAwAAAAA=";

function makePdfResume(): Buffer {
  const content = "BT /F1 12 Tf 72 720 Td (PDF resume fixture) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
  ];
  const parts = ["%PDF-1.4\n"];
  const offsets = ["0000000000 65535 f \n"];
  for (const [index, object] of objects.entries()) {
    offsets.push(`${String(Buffer.byteLength(parts.join(""), "ascii")).padStart(10, "0")} 00000 n \n`);
    parts.push(`${index + 1} 0 obj\n${object}\nendobj\n`);
  }
  const xrefOffset = Buffer.byteLength(parts.join(""), "ascii");
  parts.push(`xref\n0 ${objects.length + 1}\n${offsets.join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
  return Buffer.from(parts.join(""), "ascii");
}

test("Resume Studio completes the manual Phase 1–3 workflow without AI consent", async ({ page }) => {
  const outboundAiCalls: string[] = [];
  await page.route("**/api/ai/resume-studio", async (route) => {
    outboundAiCalls.push(route.request().url());
    await route.abort();
  });
  await page.route(/https:\/\/(api\.cloudflare\.com|api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com)\//, async (route) => {
    outboundAiCalls.push(route.request().url());
    await route.abort();
  });

  await page.goto("/resumes");
  await page.getByRole("button", { name: "Load sample workflow" }).click();
  await expect(page.getByText("Synthetic sample data loaded.")).toBeVisible();
  await expect(page.getByLabel("Prompt preview")).toContainText("Overall Result");
  await expect(page.getByLabel("Prompt preview")).toContainText("untrusted source data");

  await page.getByRole("button", { name: "Insert illustrative sample response" }).click();
  await page.getByRole("button", { name: "Continue to Phase 2" }).click();
  await expect(page.getByLabel("Prompt preview")).toContainText("one consolidated fill-in-the-blanks template");
  await page.getByRole("button", { name: "Insert illustrative sample answers" }).click();
  await page.getByRole("button", { name: "Create Phase 3 prompt" }).click();
  await expect(page.getByLabel("Prompt preview")).toContainText("Analyze the supplied job description");
  await page.getByRole("button", { name: "Insert illustrative sample analysis" }).click();
  await expect(page.getByLabel("Paste Phase 3 JD analysis")).toContainText("Role type");
  await expect(page.getByText("Phase 4 is not implemented.")).toBeVisible();
  expect(outboundAiCalls).toEqual([]);
});

test("Resume Studio sends only after consent and submits only the Phase 1 resume", async ({ page }) => {
  let submitted: Record<string, unknown> | undefined;
  await page.route("**/api/config", async (route) => {
    await route.fulfill({ json: { auth: true, email: true, ai: true } });
  });
  await page.route("**/api/account", async (route) => {
    await route.fulfill({ json: {
      id: "user-1",
      email: "user@example.com",
      name: "Test User",
      firstName: "Test",
      lastName: "User",
      currentCompany: null,
      image: null,
      emailReminders: true,
      emailAvailable: true,
      memberSince: new Date().toISOString(),
    } });
  });
  await page.route("**/api/ai/resume-studio", async (route) => {
    submitted = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ json: { response: "Cloudflare review result" } });
  });

  await page.goto("/resumes");
  await page.getByRole("button", { name: "Load sample workflow" }).click();
  await page.getByRole("button", { name: "Analyze with Cloudflare AI" }).click();
  await expect(page.getByRole("dialog", { name: "Send Phase 1 content to Cloudflare AI" })).toContainText("This sends your resume text.");
  expect(submitted).toBeUndefined();

  await page.getByRole("button", { name: "Send to Cloudflare AI" }).click();

  await expect(page.getByLabel("Paste Phase 1 review response")).toHaveValue("Cloudflare review result");
  expect(submitted).toEqual({ phase: 1, resume: expect.stringContaining("Jordan Example") });
});

test("Resume Studio reads text uploads locally, rejects unsupported files, and does not persist inputs", async ({ page }) => {
  await page.goto("/resumes");
  await page.locator('input[type="file"]').setInputFiles({
    name: "resume.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Jordan Example\nQA Engineer"),
  });
  await expect(page.getByLabel("Resume text")).toHaveValue("Jordan Example\nQA Engineer");

  await page.locator('input[type="file"]').setInputFiles({
    name: "resume.rtf",
    mimeType: "application/rtf",
    buffer: Buffer.from("not parsed"),
  });
  await expect(page.getByText("Use a PDF, DOCX, TXT, or Markdown resume file.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Resume text")).toHaveValue("");
});

test("Resume Studio extracts DOCX and PDF files in the browser", async ({ page }) => {
  await page.goto("/resumes");
  const upload = page.locator('input[type="file"]');
  await upload.setInputFiles({
    name: "resume.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: Buffer.from(DOCX_RESUME, "base64"),
  });
  await expect(page.getByLabel("Resume text")).toHaveValue("DOCX resume fixture");

  await upload.setInputFiles({
    name: "resume.pdf",
    mimeType: "application/pdf",
    buffer: makePdfResume(),
  });
  await expect(page.getByLabel("Resume text")).toHaveValue("PDF resume fixture");
});

test("Interview round question records can be created, edited, and viewed privately in the bank", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(page.getByTestId("toast")).toHaveText("Loaded 18 sample applications.");
  await page.goto("/interviews");
  const roundCard = page.locator("article.interview-round").first();
  const question = `How would you test a resilient payment flow ${Date.now()}?`;
  await roundCard.getByLabel("Question category").selectOption("System Design");
  await roundCard.getByLabel("Question asked").fill(question);
  await roundCard.getByLabel("Difficulty").selectOption("Hard");
  await roundCard.getByLabel("Your answer (optional)").fill("I would verify retries, idempotency, and recovery.");
  await roundCard.getByLabel("Feedback (optional)").fill("Cover the failure modes.");
  await roundCard.getByLabel("Preparation notes (optional)").fill("Review idempotency keys.");
  await roundCard.getByRole("button", { name: "Add question" }).click();
  await expect(roundCard.getByText(question)).toBeVisible();
  await expect(roundCard.getByText("Your answer:")).toBeVisible();

  await roundCard.getByRole("button", { name: "Edit" }).click();
  await roundCard.getByLabel("Question asked").fill(`${question} Updated`);
  await roundCard.getByRole("button", { name: "Save question" }).click();
  await expect(roundCard.getByText(`${question} Updated`)).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Interview Questions" }).click();
  await expect(page.getByRole("heading", { name: "My private questions" })).toBeVisible();
  await expect(page.getByText(`${question} Updated`)).toBeVisible();
  await expect(page.getByText("Your answer:")).toBeVisible();
});

test("Question bank has only Interview Questions and Programs tabs", async ({ page }) => {
  await page.goto("/interviews");
  await page.getByRole("main").getByRole("link", { name: "Interview Questions" }).click();
  await expect(page).toHaveURL(/\/question-bank$/);
  const tabs = page.getByRole("tab");
  const javaQuestion = "How do ArrayList and LinkedList differ, and when would you use each?";
  const hrQuestion = "How do you respond when a client or teammate disagrees with your proposed solution?";
  const programQuestion = "Write a program to remove duplicate characters from a string.";

  await expect(tabs).toHaveCount(2);
  await expect(page.getByRole("tab", { name: "Interview Questions" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByLabel("Filter by category")).toHaveValue("");
  await expect(page.getByText(javaQuestion, { exact: true })).toBeVisible();
  await expect(page.getByLabel("Filter by category").getByRole("option", { name: "Java" })).toHaveCount(1);
  await expect(page.getByLabel("Filter by category").getByRole("option", { name: "HR" })).toHaveCount(1);
  await expect(page.getByText(programQuestion, { exact: true })).toHaveCount(0);

  await page.getByLabel("Filter by category").selectOption("HR");
  await expect(page.getByText(hrQuestion, { exact: true })).toBeVisible();
  await expect(page.getByText(javaQuestion, { exact: true })).toHaveCount(0);
  await page.getByRole("tab", { name: "Programs" }).click();
  await expect(page.getByText(programQuestion, { exact: true })).toBeVisible();
  await expect(page.getByText(javaQuestion, { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Filter by category")).toHaveCount(0);
});

test("Question bank contribution is explicit, anonymous, and excludes private answers and notes", async ({ page }) => {
  let submitted: Record<string, unknown> | undefined;
  await page.route("**/api/question-bank", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({ json: { available: true, questions: [{ id: "shared-1", question: "<img src=x onerror=alert(1)>", category: "Technical", difficulty: null, submittedAt: new Date().toISOString() }] } });
      return;
    }
    submitted = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 201, json: { status: "pending", flaggedForReview: false } });
  });

  await page.goto("/settings");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(page.getByTestId("toast")).toHaveText("Loaded 18 sample applications.");
  await page.goto("/interviews");
  const roundCard = page.locator("article.interview-round").first();
  const privateQuestion = `Describe a safe deployment process ${Date.now()}?`;
  await roundCard.getByLabel("Question asked").fill(privateQuestion);
  await roundCard.getByLabel("Your answer (optional)").fill("Private answer that must never be submitted.");
  await roundCard.getByLabel("Preparation notes (optional)").fill("Private prep note that must never be submitted.");
  await roundCard.getByRole("button", { name: "Add question" }).click();
  await expect(roundCard.getByText(privateQuestion)).toBeVisible();

  await page.getByRole("main").getByRole("link", { name: "Interview Questions" }).click();
  await expect(page.getByText("<img src=x onerror=alert(1)>")).toBeVisible();
  await expect(page.locator("img[src='x']")).toHaveCount(0);
  await page.locator(".question-item").filter({ hasText: privateQuestion }).getByRole("button", { name: "Share this question anonymously…" }).click();
  await expect(page.getByRole("textbox", { name: "Interview question" })).toHaveValue(privateQuestion);
  await expect(page.getByRole("button", { name: "Submit for moderation" })).toBeDisabled();
  await page.getByLabel(/I removed identifying or confidential details/).check();
  await page.getByRole("button", { name: "Submit for moderation" }).click();
  await expect(page.getByText("Submitted anonymously for moderation. It will not be public until approved.")).toBeVisible();
  expect(submitted).toEqual({ question: privateQuestion, category: "Technical", difficulty: "", consent: true });
});
