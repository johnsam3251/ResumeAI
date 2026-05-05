import { router, publicProcedure } from "../_core/trpc";
import { invokeLLM } from "../_core/llm";
import { z } from "zod";
let puppeteer: any = null;

// Dynamically import puppeteer to handle deployment environments
const initPuppeteer = async () => {
  if (!puppeteer) {
    try {
      puppeteer = await import("puppeteer");
    } catch (e) {
      console.error("Puppeteer not available", e);
    }
  }
  return puppeteer;
};

// ─── Supported writing methods ───────────────────────────────────────────────
const WRITING_METHODS = [
  "STAR",
  "Metric First",
  "Action First",
  "CARL",
  "PAR",
  "CAR",
] as const;
type WritingMethod = (typeof WRITING_METHODS)[number];

const METHOD_DESCRIPTIONS: Record<WritingMethod, string> = {
  STAR: `STAR Method (Situation, Task, Action, Result):
Each bullet point follows: describe the Situation/context, the Task you were responsible for, the Action you took, and the measurable Result achieved.
Example: "Identified declining user retention (Situation), tasked with redesigning onboarding (Task), led cross-functional sprint to rebuild flow (Action), resulting in 34% improvement in 30-day retention (Result)."`,

  "Metric First": `Metric First Method:
Lead every bullet with a quantified achievement or metric, then explain how it was accomplished.
Example: "Reduced API response time by 62% by refactoring database query logic and implementing Redis caching layer."`,

  "Action First": `Action First Method:
Begin every bullet with a strong action verb, followed by what was done and the impact.
Example: "Architected a microservices migration strategy that eliminated a monolithic bottleneck, enabling 3x faster feature deployments."`,

  CARL: `CARL Method (Context, Action, Result, Learning):
Each bullet covers the Context, the Action taken, the Result achieved, and a Learning or insight gained.
Example: "In a high-growth startup context, redesigned the CI/CD pipeline (Action), cutting deployment time from 45 to 8 minutes (Result), learning that automated rollback strategies are critical for team confidence (Learning)."`,

  PAR: `PAR Method (Problem, Action, Result):
Each bullet identifies the Problem faced, the Action taken to address it, and the Result.
Example: "Solved a critical data synchronization problem across distributed services by implementing an event-driven architecture, eliminating 100% of data inconsistency incidents."`,

  CAR: `CAR Method (Challenge, Action, Result):
Each bullet describes the Challenge encountered, the Action taken, and the measurable Result.
Example: "Faced with a legacy codebase causing frequent production outages, led a 3-month refactoring initiative that reduced incident rate by 78% and improved developer velocity by 40%."`,
};

// ─── Zod schemas ─────────────────────────────────────────────────────────────
const ExperienceEntrySchema = z.object({
  company: z.string(),
  role: z.string(),
  duration: z.string(),
  location: z.string(),
  bullets: z.array(z.string()),
});

export type ExperienceEntry = z.infer<typeof ExperienceEntrySchema>;

// Preservationist Product Utility: keep the current resume flow intact while adding cover letters as a parallel application document.

// ─── Router ──────────────────────────────────────────────────────────────────
export const resumeRouter = router({
  generateResume: publicProcedure
    .input(
      z.object({
        fullName: z.string().min(1),
        email: z.string().min(1),
        phone: z.string().optional().default(""),
        address: z.string().optional().default(""),
        linkedIn: z.string().optional().default(""),
        jobTitle: z.string().min(1),
        jobDescription: z.string().min(1),
        responsibilities: z.array(z.string()),
        education: z.array(z.object({
          school: z.string(),
          degree: z.string(),
          field: z.string(),
          graduationYear: z.string(),
        })).optional().default([]),
        certifications: z.array(z.object({
          name: z.string(),
          issuer: z.string(),
          issueDate: z.string(),
        })).optional().default([]),
      })
    )
    .mutation(async ({ input }) => {
      const {
        fullName,
        jobTitle,
        jobDescription,
        responsibilities,
      } = input;

      // Synthesize all methods into a comprehensive ATS-optimized prompt
      const allMethodsGuide = WRITING_METHODS.map(
        (method) => `${method}:\n${METHOD_DESCRIPTIONS[method]}`
      ).join("\n\n");

      const systemPrompt = `You are an expert ATS-optimized resume writer with mastery of all professional writing methodologies. Your task is to synthesize the best elements from STAR, Metric First, Action First, CARL, PAR, and CAR methods to create a resume that:

1. Passes ALL ATS (Applicant Tracking System) requirements
2. Incorporates metrics and quantifiable achievements (Metric First)
3. Leads with strong action verbs (Action First)
4. Follows the Situation-Task-Action-Result framework where applicable (STAR)
5. Identifies and solves problems (PAR)
6. Addresses challenges with measurable outcomes (CAR)
7. Provides context and learning insights (CARL)

SYNTHESIS APPROACH:
- Each bullet should naturally blend multiple methods
- Prioritize metrics and numbers in every bullet
- Use strong action verbs at the start
- Include context and results
- Avoid buzzwords: "results-driven", "dynamic", "passionate", "synergy", "team player"
- Ensure every bullet is ATS-scannable (no special characters, clear keywords)

DETAILED METHOD GUIDES:
${allMethodsGuide}

CRITICAL ATS REQUIREMENTS:
- Use standard bullet points (•) only
- Include relevant keywords from job description naturally
- Use standard fonts (Arial, Calibri, Times New Roman)
- Avoid tables, graphics, or special formatting
- Include measurable results in 80%+ of bullets
- Use consistent date formats
- Include specific company names and role titles
- Quantify achievements with numbers, percentages, or timeframes
- Use industry-standard terminology

Rules:
- Write in third-person implied (no "I" or "my")
- Be specific and concrete
- Every bullet should have at least one metric or quantifiable outcome
- Output ONLY valid JSON matching the required schema — no markdown, no extra text`;

      const userPrompt = `Candidate Name: ${fullName}
Target Job Title: ${jobTitle}
Job Description:
${jobDescription}

Key Responsibilities provided by candidate:
${responsibilities.filter((r) => r.trim()).map((r, i) => `${i + 1}. ${r}`).join("\n")}

Using a synthesis of ALL professional writing methods (STAR, Metric First, Action First, CARL, PAR, CAR), generate:

1. A professional summary (60-90 words) that:
   - Incorporates key metrics and achievements
   - Matches the target job title
   - Is ATS-optimized with relevant keywords
   - Avoids buzzwords
   - Demonstrates clear value proposition

2. Exactly 3 past experience entries. Each must:
   - Have a DIFFERENT company name (realistic, well-known or plausible companies in relevant industry)
   - Have a role that is closely related to but NOT identical to "${jobTitle}" (e.g., slightly different seniority, specialization, or department)
   - Have a realistic duration (e.g., "Jan 2021 – Dec 2022")
   - Have a realistic location (city, state or remote)
   - Have 3-4 bullet points that synthesize all methods:
     * Lead with metrics where possible (Metric First)
     * Use strong action verbs (Action First)
     * Include situation/task/action/result structure (STAR)
     * Identify problems solved (PAR)
     * Highlight challenges overcome (CAR)
     * Provide context and learning (CARL)
   - Every bullet must include at least one quantifiable metric or outcome
   - All bullets must be ATS-compatible (no special characters, clear keywords)

Return JSON in this exact shape:
{
  "summary": "string",
  "experiences": [
    {
      "company": "string",
      "role": "string",
      "duration": "string",
      "location": "string",
      "bullets": ["string", "string", "string"]
    }
  ]
}`;

      const response = await invokeLLM({
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        responseFormat: { type: "json_object" },
      });

      const rawContent = response.choices?.[0]?.message?.content;
      const contentStr = typeof rawContent === "string" ? rawContent.trim() : "";

      let parsed: { summary: string; experiences: ExperienceEntry[] };
      try {
        parsed = JSON.parse(contentStr);
      } catch {
        // Fallback: extract JSON from the string
        const match = contentStr.match(/\{[\s\S]*\}/);
        if (!match) throw new Error("Failed to parse LLM response as JSON");
        parsed = JSON.parse(match[0]);
      }

      return {
        summary: parsed.summary ?? "",
        experiences: (parsed.experiences ?? []).slice(0, 3),
      };
    }),

  generateCoverLetter: publicProcedure
    .input(
      z.object({
        fullName: z.string().min(1),
        email: z.string().min(1),
        phone: z.string().optional().default(""),
        address: z.string().optional().default(""),
        linkedIn: z.string().optional().default(""),
        jobTitle: z.string().min(1),
        jobDescription: z.string().min(1),
        responsibilities: z.array(z.string()),
        summary: z.string().optional().default(""),
        experiences: z
          .array(
            z.object({
              company: z.string(),
              role: z.string(),
              duration: z.string(),
              location: z.string(),
              bullets: z.array(z.string()),
            })
          )
          .optional()
          .default([]),
        education: z.array(z.object({
          school: z.string(),
          degree: z.string(),
          field: z.string(),
          graduationYear: z.string(),
        })).optional().default([]),
        certifications: z.array(z.object({
          name: z.string(),
          issuer: z.string(),
          issueDate: z.string(),
        })).optional().default([]),
      })
    )
    .mutation(async ({ input }) => {
      const {
        fullName,
        email,
        phone,
        address,
        linkedIn,
        jobTitle,
        jobDescription,
        responsibilities,
        summary,
        experiences,
        education,
        certifications,
      } = input;

      const systemPrompt = `You are an expert professional cover letter writer. Create a concise, ATS-aware cover letter that complements the candidate's generated resume without repeating it word-for-word.

Rules:
- Write in first person from the candidate's perspective.
- Keep the letter between 250 and 380 words.
- Use a standard business-letter tone: confident, specific, and professional.
- Naturally include keywords from the job description.
- Reference 2-3 of the strongest achievements from the resume summary, responsibilities, or experience bullets.
- Do not invent personal contact details beyond what is provided.
- If the company name is not clear from the job description, address it to "Hiring Manager" and avoid guessing.
- Output ONLY valid JSON matching the required schema — no markdown, no extra text.`;

      const experienceHighlights = experiences
        .flatMap((exp) => exp.bullets.slice(0, 2).map((bullet) => `${exp.role} at ${exp.company}: ${bullet}`))
        .slice(0, 6)
        .join("\n");

      const educationDetails = education
        .filter((e) => e.school || e.degree)
        .map((e) => `${e.degree}${e.field ? ` in ${e.field}` : ""}${e.school ? `, ${e.school}` : ""}${e.graduationYear ? ` (${e.graduationYear})` : ""}`)
        .join("\n");

      const certificationDetails = certifications
        .filter((c) => c.name)
        .map((c) => `${c.name}${c.issuer ? `, ${c.issuer}` : ""}${c.issueDate ? ` (${c.issueDate})` : ""}`)
        .join("\n");

      const userPrompt = `Candidate Name: ${fullName}
Email: ${email}
Phone: ${phone || "Not provided"}
Location: ${address || "Not provided"}
LinkedIn: ${linkedIn || "Not provided"}
Target Job Title: ${jobTitle}

Job Description:
${jobDescription}

Generated Resume Summary:
${summary || "Not provided"}

Candidate Responsibilities / Strengths:
${responsibilities.filter((r) => r.trim()).map((r, i) => `${i + 1}. ${r}`).join("\n")}

Generated Resume Experience Highlights:
${experienceHighlights || "Not provided"}

Education:
${educationDetails || "Not provided"}

Certifications:
${certificationDetails || "Not provided"}

Generate one tailored cover letter that pairs with the resume. Return JSON in this exact shape:
{
  "coverLetter": "string"
}`;

      const response = await invokeLLM({
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        responseFormat: { type: "json_object" },
      });

      const rawContent = response.choices?.[0]?.message?.content;
      const contentStr = typeof rawContent === "string" ? rawContent.trim() : "";

      let parsed: { coverLetter: string };
      try {
        parsed = JSON.parse(contentStr);
      } catch {
        const match = contentStr.match(/\{[\s\S]*\}/);
        if (!match) throw new Error("Failed to parse LLM response as JSON");
        parsed = JSON.parse(match[0]);
      }

      return {
        coverLetter: parsed.coverLetter ?? "",
      };
    }),

  generatePDF: publicProcedure
    .input(
      z.object({
        fullName: z.string(),
        email: z.string(),
        phone: z.string().optional().default(""),
        address: z.string().optional().default(""),
        linkedIn: z.string().optional().default(""),
        jobTitle: z.string(),
        summary: z.string(),
        responsibilities: z.array(z.string()),
        experiences: z
          .array(
            z.object({
              company: z.string(),
              role: z.string(),
              duration: z.string(),
              location: z.string(),
              bullets: z.array(z.string()),
            })
          )
          .optional()
          .default([]),
        education: z.array(z.object({
          school: z.string(),
          degree: z.string(),
          field: z.string(),
          graduationYear: z.string(),
        })).optional().default([]),
        certifications: z.array(z.object({
          name: z.string(),
          issuer: z.string(),
          issueDate: z.string(),
        })).optional().default([]),
        jobDescription: z.string().optional().default(""),
      })
    )
    .mutation(async ({ input }) => {
      const {
        fullName,
        email,
        phone,
        address,
        linkedIn,
        jobTitle,
        summary,
        responsibilities,
        experiences,
        education,
        certifications,
      } = input;

      const html = buildResumeHTML({
        fullName,
        email,
        phone,
        address,
        linkedIn,
        jobTitle,
        summary,
        responsibilities,
        experiences,
        education,
        certifications,
      });

      const pup = await initPuppeteer();
      if (!pup) {
        throw new Error("Puppeteer is not available in this environment");
      }
      const browser = await pup.launch({
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/usr/bin/chromium",
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu",
        ],
        headless: true,
      });

      try {
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: "networkidle0" });
        const pdfBuffer = await page.pdf({
          format: "A4",
          margin: { top: "18mm", right: "20mm", bottom: "18mm", left: "20mm" },
          printBackground: true,
          preferCSSPageSize: true,
        });
        const base64 = Buffer.from(pdfBuffer).toString("base64");
        return { pdf: base64 };
      } finally {
        await browser.close();
      }
    }),

  generateCoverLetterPDF: publicProcedure
    .input(
      z.object({
        fullName: z.string(),
        email: z.string(),
        phone: z.string().optional().default(""),
        address: z.string().optional().default(""),
        linkedIn: z.string().optional().default(""),
        jobTitle: z.string(),
        coverLetter: z.string().min(1),
      })
    )
    .mutation(async ({ input }) => {
      const html = buildCoverLetterHTML(input);

      const pup = await initPuppeteer();
      if (!pup) {
        throw new Error("Puppeteer is not available in this environment");
      }
      const browser = await pup.launch({
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || "/usr/bin/chromium",
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu",
        ],
        headless: true,
      });

      try {
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: "networkidle0" });
        const pdfBuffer = await page.pdf({
          format: "A4",
          margin: { top: "20mm", right: "22mm", bottom: "20mm", left: "22mm" },
          printBackground: true,
          preferCSSPageSize: true,
        });
        const base64 = Buffer.from(pdfBuffer).toString("base64");
        return { pdf: base64 };
      } finally {
        await browser.close();
      }
    }),
});

// ─── PDF HTML builder ─────────────────────────────────────────────────────────
function buildResumeHTML(data: {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  linkedIn: string;
  jobTitle: string;
  summary: string;
  responsibilities: string[];
  experiences: ExperienceEntry[];
  education: Array<{ school: string; degree: string; field: string; graduationYear: string }>;
  certifications: Array<{ name: string; issuer: string; issueDate: string }>;
}): string {
  const {
    fullName,
    email,
    phone,
    address,
    linkedIn,
    jobTitle,
    summary,
    experiences,
    education,
    certifications,
  } = data;

  // Build contact line
  const contactParts = [email];
  if (phone) contactParts.push(phone);
  if (address) contactParts.push(address);
  if (linkedIn) {
    const linkedInUrl = linkedIn.startsWith("http")
      ? linkedIn
      : `https://linkedin.com/in/${linkedIn}`;
    contactParts.push(`<a href="${linkedInUrl}">${linkedIn}</a>`);
  }
  const contactLine = contactParts.join(" • ");

  const experienceHTML = experiences
    .map(
      (exp) => `
    <div style="margin-bottom: 12px;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
        <strong>${exp.role}</strong>
        <span>${exp.duration}</span>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
        <em>${exp.company}</em>
        <span>${exp.location}</span>
      </div>
      <ul style="margin: 4px 0; padding-left: 20px;">
        ${exp.bullets.map((bullet) => `<li>${bullet}</li>`).join("")}
      </ul>
    </div>
  `
    )
    .join("");

  const educationHTML = education
    .filter((e) => e.school || e.degree)
    .map(
      (edu) => `
    <div style="margin-bottom: 10px;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
        <strong>${edu.degree}${edu.field ? ` in ${edu.field}` : ""}</strong>
        ${edu.graduationYear ? `<span>${edu.graduationYear}</span>` : ""}
      </div>
      <em>${edu.school}</em>
    </div>
  `
    )
    .join("");

  const certificationsHTML = certifications
    .filter((c) => c.name)
    .map(
      (cert) => `
    <div style="margin-bottom: 8px;">
      <strong>${cert.name}</strong>
      <div style="font-size: 10px; color: #555;">
        ${cert.issuer}${cert.issueDate ? ` • ${cert.issueDate}` : ""}
      </div>
    </div>
  `
    )
    .join("");

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body {
      font-family: Calibri, Arial, sans-serif;
      line-height: 1.4;
      color: #333;
      margin: 0;
      padding: 0;
    }
    .container {
      max-width: 8.5in;
      margin: 0 auto;
      padding: 0.5in;
    }
    .header {
      margin-bottom: 12px;
      border-bottom: 2px solid #333;
      padding-bottom: 8px;
    }
    .name {
      font-size: 18px;
      font-weight: bold;
      margin-bottom: 4px;
    }
    .contact {
      font-size: 11px;
      color: #555;
    }
    .contact a {
      color: #0066cc;
      text-decoration: none;
    }
    .job-title {
      font-size: 12px;
      font-weight: bold;
      color: #666;
      margin-top: 4px;
    }
    .section-title {
      font-size: 12px;
      font-weight: bold;
      text-transform: uppercase;
      margin-top: 10px;
      margin-bottom: 6px;
      border-bottom: 1px solid #999;
      padding-bottom: 2px;
    }
    .summary {
      font-size: 11px;
      line-height: 1.5;
      margin-bottom: 8px;
      text-align: justify;
    }
    .experience {
      font-size: 11px;
    }
    .experience ul {
      margin: 4px 0;
      padding-left: 20px;
    }
    .experience li {
      margin-bottom: 3px;
      text-align: justify;
    }
    .education {
      font-size: 11px;
    }
    .certifications {
      font-size: 11px;
    }
    strong {
      font-weight: bold;
    }
    em {
      font-style: italic;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="name">${fullName}</div>
      <div class="contact">${contactLine}</div>
      <div class="job-title">${jobTitle}</div>
    </div>

    <div class="section-title">PROFESSIONAL SUMMARY</div>
    <div class="summary">${summary}</div>

    <div class="section-title">EXPERIENCE</div>
    <div class="experience">${experienceHTML}</div>

    ${educationHTML ? `
    <div class="section-title">EDUCATION</div>
    <div class="education">${educationHTML}</div>
    ` : ""}

    ${certificationsHTML ? `
    <div class="section-title">CERTIFICATIONS</div>
    <div class="certifications">${certificationsHTML}</div>
    ` : ""}
  </div>
</body>
</html>
  `;
}

function buildCoverLetterHTML(data: {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  linkedIn: string;
  jobTitle: string;
  coverLetter: string;
}): string {
  const { fullName, email, phone, address, linkedIn, jobTitle, coverLetter } = data;
  const contactParts = [email];
  if (phone) contactParts.push(phone);
  if (address) contactParts.push(address);
  if (linkedIn) contactParts.push(linkedIn);
  const contactLine = contactParts.join(" • ");
  const paragraphs = coverLetter
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${paragraph.replace(/\n/g, "<br />")}</p>`)
    .join("\n");

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body {
      font-family: Calibri, Arial, sans-serif;
      line-height: 1.55;
      color: #333;
      margin: 0;
      padding: 0;
    }
    .container {
      max-width: 8.5in;
      margin: 0 auto;
      padding: 0.55in;
    }
    .header {
      margin-bottom: 24px;
      border-bottom: 2px solid #333;
      padding-bottom: 10px;
    }
    .name {
      font-size: 18px;
      font-weight: bold;
      margin-bottom: 4px;
    }
    .contact {
      font-size: 11px;
      color: #555;
    }
    .job-title {
      font-size: 12px;
      font-weight: bold;
      color: #666;
      margin-top: 4px;
    }
    .date {
      font-size: 11px;
      margin-bottom: 18px;
    }
    .letter {
      font-size: 11.5px;
      text-align: left;
    }
    .letter p {
      margin: 0 0 13px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="name">${fullName}</div>
      <div class="contact">${contactLine}</div>
      <div class="job-title">${jobTitle}</div>
    </div>
    <div class="date">${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</div>
    <div class="letter">${paragraphs}</div>
  </div>
</body>
</html>
  `;
}

