import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  FileText,
  Sparkles,
  Download,
  Loader2,
  Plus,
  Trash2,
  CheckCircle2,
  Phone,
  MapPin,
  Linkedin,
  Mail,
  Zap,
  Award,
  BookOpen,
  PenLine,
} from "lucide-react";
import { useState } from "react";

// Preservationist Product Utility: retain the existing resume workflow and surface cover letters as a parallel application document.

// ─── Types ────────────────────────────────────────────────────────────────────
interface ExperienceEntry {
  company: string;
  role: string;
  duration: string;
  location: string;
  bullets: string[];
}

interface EducationEntry {
  school: string;
  degree: string;
  field: string;
  graduationYear: string;
}

interface CertificationEntry {
  name: string;
  issuer: string;
  issueDate: string;
}

interface ResumeData {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  linkedIn: string;
  jobTitle: string;
  jobDescription: string;
  responsibilities: string[];
  education: EducationEntry[];
  certifications: CertificationEntry[];
  summary: string;
  experiences: ExperienceEntry[];
  coverLetter: string;
}

const EMPTY_FORM: ResumeData = {
  fullName: "",
  email: "",
  phone: "",
  address: "",
  linkedIn: "",
  jobTitle: "",
  jobDescription: "",
  responsibilities: [""],
  education: [{ school: "", degree: "", field: "", graduationYear: "" }],
  certifications: [{ name: "", issuer: "", issueDate: "" }],
  summary: "",
  experiences: [],
  coverLetter: "",
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function Home() {
  const [form, setForm] = useState<ResumeData>(EMPTY_FORM);
  const [generated, setGenerated] = useState(false);

  const generateResume = trpc.resume.generateResume.useMutation();
  const generateCoverLetter = trpc.resume.generateCoverLetter.useMutation();
  const generatePDF = trpc.resume.generatePDF.useMutation();
  const generateCoverLetterPDF = trpc.resume.generateCoverLetterPDF.useMutation();

  const isGenerating = generateResume.isPending || generateCoverLetter.isPending;
  const isDownloadingResume = generatePDF.isPending;
  const isDownloadingCoverLetter = generateCoverLetterPDF.isPending;

  const filledResponsibilities = form.responsibilities.filter((r) => r.trim().length > 0);
  const filledEducation = form.education.filter((e) => e.school.trim() || e.degree.trim());
  const filledCertifications = form.certifications.filter((c) => c.name.trim());

  // Only require: fullName, email (valid format), jobTitle, jobDescription, and at least one responsibility
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
  const canGenerate =
    form.fullName.trim() &&
    form.email.trim() &&
    isEmailValid &&
    form.jobTitle.trim() &&
    form.jobDescription.trim() &&
    filledResponsibilities.length > 0;

  function updateField<K extends keyof ResumeData>(key: K, value: ResumeData[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key !== "summary" && key !== "experiences" && key !== "coverLetter") setGenerated(false);
  }

  function updateResponsibility(index: number, value: string) {
    const updated = [...form.responsibilities];
    updated[index] = value;
    setForm((prev) => ({ ...prev, responsibilities: updated }));
    setGenerated(false);
  }

  function addResponsibility() {
    setForm((prev) => ({
      ...prev,
      responsibilities: [...prev.responsibilities, ""],
    }));
  }

  function removeResponsibility(index: number) {
    if (form.responsibilities.length <= 1) return;
    const updated = form.responsibilities.filter((_, i) => i !== index);
    setForm((prev) => ({ ...prev, responsibilities: updated }));
    setGenerated(false);
  }

  function handleResponsibilityKeyDown(
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    index: number
  ) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      addResponsibility();
    }
    if (
      e.key === "Backspace" &&
      form.responsibilities[index] === "" &&
      form.responsibilities.length > 1
    ) {
      e.preventDefault();
      removeResponsibility(index);
    }
  }

  function updateEducation(index: number, field: keyof EducationEntry, value: string) {
    const updated = [...form.education];
    updated[index] = { ...updated[index], [field]: value };
    setForm((prev) => ({ ...prev, education: updated }));
    setGenerated(false);
  }

  function addEducation() {
    setForm((prev) => ({
      ...prev,
      education: [...prev.education, { school: "", degree: "", field: "", graduationYear: "" }],
    }));
  }

  function removeEducation(index: number) {
    if (form.education.length <= 1) return;
    const updated = form.education.filter((_, i) => i !== index);
    setForm((prev) => ({ ...prev, education: updated }));
    setGenerated(false);
  }

  function updateCertification(index: number, field: keyof CertificationEntry, value: string) {
    const updated = [...form.certifications];
    updated[index] = { ...updated[index], [field]: value };
    setForm((prev) => ({ ...prev, certifications: updated }));
    setGenerated(false);
  }

  function addCertification() {
    setForm((prev) => ({
      ...prev,
      certifications: [...prev.certifications, { name: "", issuer: "", issueDate: "" }],
    }));
  }

  function removeCertification(index: number) {
    if (form.certifications.length <= 1) return;
    const updated = form.certifications.filter((_, i) => i !== index);
    setForm((prev) => ({ ...prev, certifications: updated }));
    setGenerated(false);
  }

  async function handleGenerate() {
    if (!canGenerate) {
      toast.error("Please fill in all required fields with a valid email address.");
      return;
    }

    try {
      const result = await generateResume.mutateAsync({
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        address: form.address,
        linkedIn: form.linkedIn,
        jobTitle: form.jobTitle,
        jobDescription: form.jobDescription,
        responsibilities: filledResponsibilities,
        education: filledEducation,
        certifications: filledCertifications,
      });

      const coverLetterResult = await generateCoverLetter.mutateAsync({
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        address: form.address,
        linkedIn: form.linkedIn,
        jobTitle: form.jobTitle,
        jobDescription: form.jobDescription,
        responsibilities: filledResponsibilities,
        summary: result.summary,
        experiences: result.experiences,
        education: filledEducation,
        certifications: filledCertifications,
      });

      setForm((prev) => ({
        ...prev,
        summary: result.summary,
        experiences: result.experiences,
        coverLetter: coverLetterResult.coverLetter,
        responsibilities: prev.responsibilities.filter((r) => r.trim().length > 0),
      }));
      setGenerated(true);
      toast.success("Resume and cover letter generated successfully!");
    } catch {
      toast.error("Failed to generate documents. Please try again.");
    }
  }

  async function handleDownloadPDF() {
    try {
      const result = await generatePDF.mutateAsync({
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        address: form.address,
        linkedIn: form.linkedIn,
        jobTitle: form.jobTitle,
        summary: form.summary,
        responsibilities: filledResponsibilities,
        experiences: form.experiences,
        education: filledEducation,
        certifications: filledCertifications,
        jobDescription: form.jobDescription,
      });

      downloadBase64Pdf(result.pdf, `${form.fullName.replace(/\s+/g, "_")}_Resume.pdf`);
      toast.success("Resume downloaded successfully!");
    } catch (error) {
      console.error("Resume PDF download error:", error);
      toast.error("Failed to generate resume PDF. Please try again.");
    }
  }

  async function handleDownloadCoverLetterPDF() {
    if (!form.coverLetter.trim()) {
      toast.error("Generate a cover letter before downloading it.");
      return;
    }

    try {
      const result = await generateCoverLetterPDF.mutateAsync({
        fullName: form.fullName,
        email: form.email,
        phone: form.phone,
        address: form.address,
        linkedIn: form.linkedIn,
        jobTitle: form.jobTitle,
        coverLetter: form.coverLetter,
      });

      downloadBase64Pdf(result.pdf, `${form.fullName.replace(/\s+/g, "_")}_Cover_Letter.pdf`);
      toast.success("Cover letter downloaded successfully!");
    } catch (error) {
      console.error("Cover letter PDF download error:", error);
      toast.error("Failed to generate cover letter PDF. Please try again.");
    }
  }

  function downloadBase64Pdf(pdf: string, filename: string) {
    const byteCharacters = atob(pdf);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Build contact line for preview
  const contactParts: string[] = [];
  if (form.email) contactParts.push(form.email);
  if (form.phone) contactParts.push(form.phone);
  if (form.address) contactParts.push(form.address);
  if (form.linkedIn) contactParts.push(form.linkedIn);

  return (
    <div className="min-h-screen bg-background" style={{ fontFamily: "'Inter', sans-serif" }}>
      {/* ── App Header ── */}
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
              <FileText className="w-4 h-4 text-primary-foreground" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-semibold text-foreground tracking-tight">ResumeAI</span>
              <span className="hidden sm:inline text-xs text-muted-foreground font-medium uppercase tracking-widest">
                ATS Optimizer
              </span>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
              <span>ATS-Optimized</span>
            </div>
            <div className="w-px h-3 bg-border" />
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>AI-Powered</span>
            </div>
            <div className="w-px h-3 bg-border" />
            <div className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-blue-500" />
              <span>Multi-Method</span>
            </div>
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="max-w-7xl mx-auto px-6 pt-12 pb-8">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent text-accent-foreground text-xs font-medium mb-5 border border-border">
            <Sparkles className="w-3 h-3" />
            AI-Powered Application Builder
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight leading-tight mb-3">
            Land your next role with a resume
            <br className="hidden sm:block" />
            <span className="text-primary/70"> that passes every ATS scan.</span>
          </h1>
          <p className="text-muted-foreground text-base leading-relaxed">
            Fill in your core details and let AI craft a tailored professional resume plus a matching cover letter using advanced writing methods — automatically optimized for ATS systems. Education and certifications are optional.
          </p>
        </div>
      </section>

      {/* ── Main split-panel layout ── */}
      <main className="max-w-7xl mx-auto px-6 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">

          {/* ════ LEFT: Input Form ════ */}
          <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
            <div className="px-7 py-5 border-b border-border bg-muted/30">
              <h2 className="text-base font-semibold text-foreground">Your Information</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Required fields marked with *. Others are optional.
              </p>
            </div>

            <div className="px-7 py-7 space-y-6 max-h-[calc(100vh-200px)] overflow-y-auto">

              {/* ── Personal Info ── */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="text-sm font-medium text-foreground">
                    Full Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="fullName"
                    placeholder="e.g. Alexandra Chen"
                    value={form.fullName}
                    onChange={(e) => updateField("fullName", e.target.value)}
                    className="h-10 bg-background border-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-medium text-foreground flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                    Email Address <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="e.g. alex@example.com"
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    className={`h-10 bg-background border-input ${
                      form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
                        ? "border-destructive focus-visible:ring-destructive"
                        : ""
                    }`}
                  />
                  {form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) && (
                    <p className="text-xs text-destructive mt-1">Please enter a valid email address.</p>
                  )}
                </div>
              </div>

              {/* ── Phone & Address ── */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-sm font-medium text-foreground flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                    Phone Number
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="e.g. +1 (555) 123-4567"
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    className="h-10 bg-background border-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="address" className="text-sm font-medium text-foreground flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
                    Location / Address
                  </Label>
                  <Input
                    id="address"
                    placeholder="e.g. San Francisco, CA"
                    value={form.address}
                    onChange={(e) => updateField("address", e.target.value)}
                    className="h-10 bg-background border-input"
                  />
                </div>
              </div>

              {/* ── LinkedIn ── */}
              <div className="space-y-2">
                <Label htmlFor="linkedIn" className="text-sm font-medium text-foreground flex items-center gap-1.5">
                  <Linkedin className="w-3.5 h-3.5 text-muted-foreground" />
                  LinkedIn Profile URL
                </Label>
                <Input
                  id="linkedIn"
                  type="url"
                  placeholder="e.g. linkedin.com/in/alexandrachen"
                  value={form.linkedIn}
                  onChange={(e) => updateField("linkedIn", e.target.value)}
                  className="h-10 bg-background border-input"
                />
              </div>

              {/* ── Job Title ── */}
              <div className="space-y-2">
                <Label htmlFor="jobTitle" className="text-sm font-medium text-foreground">
                  Target Job Title <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="jobTitle"
                  placeholder="e.g. Senior Product Manager"
                  value={form.jobTitle}
                  onChange={(e) => updateField("jobTitle", e.target.value)}
                  className="h-10 bg-background border-input"
                />
              </div>

              {/* ── Job Description ── */}
              <div className="space-y-2">
                <Label htmlFor="jobDescription" className="text-sm font-medium text-foreground">
                  Job Description <span className="text-destructive">*</span>
                </Label>
                <p className="text-xs text-muted-foreground">
                  Paste the job posting. AI will extract keywords for ATS optimization.
                </p>
                <Textarea
                  id="jobDescription"
                  placeholder="Paste the full job description here..."
                  value={form.jobDescription}
                  onChange={(e) => updateField("jobDescription", e.target.value)}
                  className="min-h-[100px] bg-background border-input resize-none text-sm leading-relaxed"
                />
              </div>

              {/* ── Key Responsibilities ── */}
              <div className="space-y-3">
                <div>
                  <Label className="text-sm font-medium text-foreground">
                    Key Responsibilities <span className="text-destructive">*</span>
                  </Label>
                  <p className="text-xs text-muted-foreground mt-1">
                    Each entry becomes a bullet point. Press Enter to add a new one.
                  </p>
                </div>
                <div className="space-y-2">
                  {form.responsibilities.map((resp, index) => (
                    <div key={index} className="flex items-start gap-2 group">
                      <div className="mt-3 w-1.5 h-1.5 rounded-full bg-muted-foreground/40 flex-shrink-0" />
                      <Textarea
                        value={resp}
                        onChange={(e) => updateResponsibility(index, e.target.value)}
                        onKeyDown={(e) => handleResponsibilityKeyDown(e, index)}
                        placeholder={`Responsibility ${index + 1}...`}
                        className="flex-1 min-h-[40px] max-h-[100px] bg-background border-input resize-none text-sm leading-relaxed py-2"
                        rows={1}
                      />
                      {form.responsibilities.length > 1 && (
                        <button
                          onClick={() => removeResponsibility(index)}
                          className="mt-2 p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-all flex-shrink-0"
                          aria-label="Remove"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  onClick={addResponsibility}
                  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors py-1"
                >
                  <Plus className="w-4 h-4" />
                  Add another responsibility
                </button>
              </div>

              {/* ── Education Section ── */}
              <div className="space-y-3 pt-4 border-t border-border">
                <div>
                  <Label className="text-sm font-medium text-foreground flex items-center gap-2">
                    <BookOpen className="w-4 h-4" />
                    Education
                  </Label>
                  <p className="text-xs text-muted-foreground mt-1">Optional. Leave blank to skip this section.</p>
                </div>
                <div className="space-y-3">
                  {form.education.map((edu, index) => (
                    <div key={index} className="space-y-2 p-3 rounded-lg bg-muted/30 border border-border group">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <Input
                          placeholder="School/University"
                          value={edu.school}
                          onChange={(e) => updateEducation(index, "school", e.target.value)}
                          className="h-9 text-sm bg-background border-input"
                        />
                        <Input
                          placeholder="Degree (e.g., B.S., M.A.)"
                          value={edu.degree}
                          onChange={(e) => updateEducation(index, "degree", e.target.value)}
                          className="h-9 text-sm bg-background border-input"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <Input
                          placeholder="Field of Study"
                          value={edu.field}
                          onChange={(e) => updateEducation(index, "field", e.target.value)}
                          className="h-9 text-sm bg-background border-input"
                        />
                        <Input
                          placeholder="Graduation Year (e.g., 2020)"
                          value={edu.graduationYear}
                          onChange={(e) => updateEducation(index, "graduationYear", e.target.value)}
                          className="h-9 text-sm bg-background border-input"
                        />
                      </div>
                      {form.education.length > 1 && (
                        <button
                          onClick={() => removeEducation(index)}
                          className="mt-2 p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-all"
                          aria-label="Remove"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  onClick={addEducation}
                  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors py-1"
                >
                  <Plus className="w-4 h-4" />
                  Add education
                </button>
              </div>

              {/* ── Certifications Section ── */}
              <div className="space-y-3 pt-4 border-t border-border">
                <div>
                  <Label className="text-sm font-medium text-foreground flex items-center gap-2">
                    <Award className="w-4 h-4" />
                    Certifications
                  </Label>
                  <p className="text-xs text-muted-foreground mt-1">Optional. Leave blank to skip this section.</p>
                </div>
                <div className="space-y-3">
                  {form.certifications.map((cert, index) => (
                    <div key={index} className="space-y-2 p-3 rounded-lg bg-muted/30 border border-border group">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <Input
                          placeholder="Certification Name"
                          value={cert.name}
                          onChange={(e) => updateCertification(index, "name", e.target.value)}
                          className="h-9 text-sm bg-background border-input"
                        />
                        <Input
                          placeholder="Issuing Organization"
                          value={cert.issuer}
                          onChange={(e) => updateCertification(index, "issuer", e.target.value)}
                          className="h-9 text-sm bg-background border-input"
                        />
                      </div>
                      <Input
                        placeholder="Issue Date (e.g., Jan 2023)"
                        value={cert.issueDate}
                        onChange={(e) => updateCertification(index, "issueDate", e.target.value)}
                        className="h-9 text-sm bg-background border-input"
                      />
                      {form.certifications.length > 1 && (
                        <button
                          onClick={() => removeCertification(index)}
                          className="mt-2 p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 opacity-0 group-hover:opacity-100 transition-all"
                          aria-label="Remove"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  onClick={addCertification}
                  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors py-1"
                >
                  <Plus className="w-4 h-4" />
                  Add certification
                </button>
              </div>
            </div>

            {/* ── Generate Button ── */}
            <div className="px-7 py-5 border-t border-border bg-muted/20">
              <Button
                onClick={handleGenerate}
                disabled={!canGenerate || isGenerating}
                size="lg"
                className="w-full"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Generating documents...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Generate Resume + Cover Letter
                  </>
                )}
              </Button>
              {!canGenerate && (
                <p className="text-xs text-muted-foreground text-center mt-3">
                  Fill in: Full Name, a valid Email address, Job Title, Job Description, and at least one Responsibility.
                </p>
              )}
            </div>
          </div>

          {/* ════ RIGHT: Resume Preview ════ */}
          <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden sticky top-24">
            <div className="px-7 py-5 border-b border-border bg-muted/30 flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Application Preview</h2>
              {generated && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-500/10 border border-green-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                  <span className="text-xs font-medium text-green-700">Application Ready</span>
                </div>
              )}
            </div>

            <div className="px-7 py-7 max-h-[calc(100vh-200px)] overflow-y-auto">
              {generated && form.summary ? (
                <div className="space-y-6 text-sm">
                  {/* Header */}
                  <div className="border-b border-border pb-4">
                    <h3 className="text-lg font-bold text-foreground">{form.fullName}</h3>
                    {contactParts.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                        {form.email && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Mail className="w-3 h-3" />
                            {form.email}
                          </span>
                        )}
                        {form.phone && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <span className="text-muted-foreground/50">•</span>
                            <Phone className="w-3 h-3" />
                            {form.phone}
                          </span>
                        )}
                        {form.address && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <span className="text-muted-foreground/50">•</span>
                            <MapPin className="w-3 h-3" />
                            {form.address}
                          </span>
                        )}
                        {form.linkedIn && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <span className="text-muted-foreground/50">•</span>
                            <Linkedin className="w-3 h-3" />
                            {form.linkedIn}
                          </span>
                        )}
                      </div>
                    )}
                    {form.jobTitle && (
                      <p className="text-xs font-semibold text-foreground mt-2">{form.jobTitle}</p>
                    )}
                  </div>

                  {/* Summary */}
                  <div>
                    <h4 className="text-xs font-bold text-foreground uppercase tracking-wide mb-2">
                      Professional Summary
                    </h4>
                    <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap">
                      {form.summary}
                    </p>
                  </div>

                  {/* Experience */}
                  {form.experiences.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-foreground uppercase tracking-wide mb-3">
                        Experience
                      </h4>
                      <div className="space-y-4">
                        {form.experiences.map((exp, idx) => (
                          <div key={idx}>
                            <div className="flex justify-between items-start">
                              <div>
                                <p className="text-xs font-semibold text-foreground">{exp.role}</p>
                                <p className="text-xs text-muted-foreground">{exp.company}</p>
                              </div>
                              <p className="text-xs text-muted-foreground text-right">{exp.duration}</p>
                            </div>
                            <p className="text-xs text-muted-foreground mb-2">{exp.location}</p>
                            <ul className="space-y-1">
                              {exp.bullets.map((bullet, bidx) => (
                                <li key={bidx} className="text-xs text-foreground leading-relaxed flex gap-2">
                                  <span className="text-muted-foreground flex-shrink-0">•</span>
                                  <span>{bullet}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Education */}
                  {filledEducation.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-foreground uppercase tracking-wide mb-3">
                        Education
                      </h4>
                      <div className="space-y-3">
                        {filledEducation.map((edu, idx) => (
                          <div key={idx}>
                            <div className="flex justify-between items-start">
                              <div>
                                <p className="text-xs font-semibold text-foreground">{edu.degree} in {edu.field}</p>
                                <p className="text-xs text-muted-foreground">{edu.school}</p>
                              </div>
                              {edu.graduationYear && (
                                <p className="text-xs text-muted-foreground text-right">{edu.graduationYear}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Certifications */}
                  {filledCertifications.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-foreground uppercase tracking-wide mb-3">
                        Certifications
                      </h4>
                      <div className="space-y-2">
                        {filledCertifications.map((cert, idx) => (
                          <div key={idx}>
                            <p className="text-xs font-semibold text-foreground">{cert.name}</p>
                            <p className="text-xs text-muted-foreground">{cert.issuer}</p>
                            {cert.issueDate && (
                              <p className="text-xs text-muted-foreground">{cert.issueDate}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Cover Letter */}
                  {form.coverLetter && (
                    <div className="pt-4 border-t border-border">
                      <h4 className="text-xs font-bold text-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
                        <PenLine className="w-3.5 h-3.5 text-primary" />
                        Cover Letter
                      </h4>
                      <div className="rounded-xl border border-border bg-muted/20 p-4">
                        <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap">
                          {form.coverLetter}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Download Buttons */}
                  <div className="pt-4 border-t border-border space-y-2">
                    <Button
                      onClick={handleDownloadPDF}
                      disabled={isDownloadingResume}
                      size="sm"
                      className="w-full"
                      variant="default"
                    >
                      {isDownloadingResume ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                          Generating Resume PDF...
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5 mr-2" />
                          Download Resume PDF
                        </>
                      )}
                    </Button>
                    <Button
                      onClick={handleDownloadCoverLetterPDF}
                      disabled={isDownloadingCoverLetter || !form.coverLetter}
                      size="sm"
                      className="w-full"
                      variant="outline"
                    >
                      {isDownloadingCoverLetter ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                          Generating Cover Letter PDF...
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5 mr-2" />
                          Download Cover Letter PDF
                        </>
                      )}
                    </Button>
                    <p className="text-xs text-muted-foreground text-center mt-2">
                      Arial font · No tables or graphics · ATS-compatible exports
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <FileText className="w-12 h-12 text-muted-foreground/30 mb-3" />
                  <p className="text-sm font-medium text-foreground mb-1">Your resume preview will appear here</p>
                  <p className="text-xs text-muted-foreground">
                    Fill in required fields and click "Generate Resume + Cover Letter" to see your ATS-optimized application documents.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* ── Tips Section ── */}
      <section className="max-w-7xl mx-auto px-6 pb-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg bg-accent/50 border border-border">
            <p className="text-xs font-semibold text-foreground mb-1">✓ Multi-Method Synthesis</p>
            <p className="text-xs text-muted-foreground">
              Uses STAR, Metric First, Action First, CARL, PAR, and CAR methods automatically.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-accent/50 border border-border">
            <p className="text-xs font-semibold text-foreground mb-1">✓ ATS-Optimized</p>
            <p className="text-xs text-muted-foreground">
              Passes all ATS systems with keyword alignment and proper formatting.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-accent/50 border border-border">
            <p className="text-xs font-semibold text-foreground mb-1">✓ Metrics-Driven</p>
            <p className="text-xs text-muted-foreground">
              Every bullet includes quantifiable achievements and measurable outcomes.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-accent/50 border border-border">
            <p className="text-xs font-semibold text-foreground mb-1">✓ Resume + Cover Letter</p>
            <p className="text-xs text-muted-foreground">
              Add education, certifications, and contact info only if you want to include them.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
