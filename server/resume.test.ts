import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the LLM invocation
vi.mock("./_core/llm", () => ({
  invokeLLM: vi.fn().mockImplementation(async (params: any) => {
    const promptText = params.messages.map((message: any) => String(message.content)).join("\n").toLowerCase();
    const content = promptText.includes("cover letter")
      ? JSON.stringify({
          coverLetter:
            "Dear Hiring Manager,\n\nI am excited to apply for the Senior Product Manager role. My background in product strategy, cross-functional leadership, and measurable user engagement growth aligns closely with your needs.\n\nSincerely,\nAlexandra Chen",
        })
      : JSON.stringify({
          summary:
            "Experienced Senior Product Manager with 8+ years driving product strategy and cross-functional alignment. Proven track record of delivering user-centric solutions that increase engagement and revenue.",
          experiences: [
            {
              company: "Tech Company A",
              role: "Senior Product Manager",
              duration: "Jan 2021 - Dec 2023",
              location: "San Francisco, CA",
              bullets: ["Led product strategy", "Increased engagement by 35%", "Managed cross-functional teams"],
            },
            {
              company: "Tech Company B",
              role: "Product Manager",
              duration: "Jan 2019 - Dec 2020",
              location: "New York, NY",
              bullets: ["Managed product roadmap", "Coordinated with engineering teams", "Launched 5 major features"],
            },
            {
              company: "Tech Company C",
              role: "Associate Product Manager",
              duration: "Jan 2017 - Dec 2018",
              location: "Boston, MA",
              bullets: ["Analyzed user data", "Supported product launches", "Conducted user research"],
            },
          ],
        });

    return { choices: [{ message: { content } }] };
  }),
}));

// Mock puppeteer to avoid launching a real browser in tests
const mockedBrowser = {
  newPage: vi.fn().mockResolvedValue({
    setContent: vi.fn().mockResolvedValue(undefined),
    pdf: vi.fn().mockResolvedValue(Buffer.from("fake-pdf-content")),
  }),
  close: vi.fn().mockResolvedValue(undefined),
};
const mockedLaunch = vi.fn().mockResolvedValue(mockedBrowser);

vi.mock("puppeteer", () => ({
  launch: mockedLaunch,
  default: {
    launch: mockedLaunch,
  },
}));

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("resume.generateResume", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a non-empty summary string from the LLM", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.resume.generateResume({
      fullName: "Alexandra Chen",
      email: "alex@example.com",
      jobTitle: "Senior Product Manager",
      jobDescription:
        "We are looking for a Senior PM to lead product strategy, work with engineering and design teams, and drive user engagement metrics.",
      responsibilities: ["Lead product strategy", "Work with teams"],
    });

    expect(result).toHaveProperty("summary");
    expect(typeof result.summary).toBe("string");
    expect(result.summary.length).toBeGreaterThan(10);
    expect(result).toHaveProperty("experiences");
    expect(Array.isArray(result.experiences)).toBe(true);
  });

  it("throws when required fields are missing", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.resume.generateResume({
        fullName: "",
        email: "test@example.com",
        jobTitle: "PM",
        jobDescription: "Some description",
        responsibilities: ["test"],
      })
    ).rejects.toThrow();
  });
});

describe("resume.generatePDF", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a base64-encoded PDF string", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.resume.generatePDF({
      fullName: "Alexandra Chen",
      email: "alex@example.com",
      jobTitle: "Senior Product Manager",
      summary:
        "Experienced PM with a track record of delivering user-centric products.",
      responsibilities: [
        "Led cross-functional teams of 12+ engineers and designers",
        "Increased user retention by 35% through data-driven feature prioritization",
        "Managed product roadmap aligned with company OKRs",
      ],
      jobDescription: "Senior PM role at a fast-growing SaaS company.",
    });

    expect(result).toHaveProperty("pdf");
    expect(typeof result.pdf).toBe("string");
    // base64 string should be non-empty
    expect(result.pdf.length).toBeGreaterThan(0);
  });

  it("still returns a PDF even with empty optional fields (graceful handling)", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    // PDF generation is lenient — it renders whatever is provided
    const result = await caller.resume.generatePDF({
      fullName: "Test User",
      email: "test@example.com",
      jobTitle: "Engineer",
      summary: "A brief summary.",
      responsibilities: [],
      jobDescription: "",
    });

    expect(result).toHaveProperty("pdf");
    expect(typeof result.pdf).toBe("string");
  });
});

describe("resume.generateCoverLetter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a tailored cover letter string from the LLM", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.resume.generateCoverLetter({
      fullName: "Alexandra Chen",
      email: "alex@example.com",
      jobTitle: "Senior Product Manager",
      jobDescription:
        "We are looking for a Senior PM to lead product strategy, work with engineering and design teams, and drive user engagement metrics.",
      responsibilities: ["Lead product strategy", "Work with teams"],
      summary: "Experienced PM with measurable growth outcomes.",
      experiences: [
        {
          company: "Tech Company A",
          role: "Senior Product Manager",
          duration: "Jan 2021 - Dec 2023",
          location: "San Francisco, CA",
          bullets: ["Increased engagement by 35%"],
        },
      ],
    });

    expect(result).toHaveProperty("coverLetter");
    expect(typeof result.coverLetter).toBe("string");
    expect(result.coverLetter.length).toBeGreaterThan(20);
  });

  it("throws when cover letter required fields are missing", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.resume.generateCoverLetter({
        fullName: "",
        email: "test@example.com",
        jobTitle: "PM",
        jobDescription: "Some description",
        responsibilities: ["test"],
      })
    ).rejects.toThrow();
  });
});

describe("resume.generateCoverLetterPDF", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a base64-encoded cover letter PDF string", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.resume.generateCoverLetterPDF({
      fullName: "Alexandra Chen",
      email: "alex@example.com",
      jobTitle: "Senior Product Manager",
      coverLetter: "Dear Hiring Manager,\n\nI am excited to apply.\n\nSincerely,\nAlexandra Chen",
    });

    expect(result).toHaveProperty("pdf");
    expect(typeof result.pdf).toBe("string");
    expect(result.pdf.length).toBeGreaterThan(0);
  });
});

