import { HttpClient } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ResumeService } from '../../../services/resume/resume-service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-tailor-resume',
  templateUrl: './tailor-resume.html',
  styleUrls: ['./tailor-resume.css'],
  imports: [ReactiveFormsModule, CommonModule, FormsModule],
  standalone: true,
})
export class TailorResumeComponent implements OnInit {
  tailorForm: FormGroup;
  resumeId: string | null = null;
  targetTitle: string | null = null;
  isLoading = false;
  successMessage: string | null = null;
  errorMessage: string | null = null;
  extractingUrl = false;
  urlError: string | null = null;
  previewData: any = null;
  editingChangeId: string | null = null;
  editingValue: string = '';
  acceptedChanges: Set<string> = new Set();

  constructor(
    private route: ActivatedRoute,
    private fb: FormBuilder,
    private http: HttpClient,
    private router: Router,
    private resumeService: ResumeService,
  ) {
    this.tailorForm = this.fb.group({
      jobUrl: [''],
      jobDescription: ['', [Validators.required, Validators.minLength(100)]],
    });
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      this.resumeId = params['id'] || null;
      this.targetTitle = params['title'] ? decodeURIComponent(params['title']) : null;

      if (!this.resumeId || !this.targetTitle?.trim()) {
        this.errorMessage = 'Invalid resume selection. Please choose a resume.';
        this.tailorForm.disable();
      }
    });
  }

  get jobDescription() {
    return this.tailorForm.get('jobDescription');
  }
  get jobUrl() {
    return this.tailorForm.get('jobUrl');
  }

  extractJobDescription(): void {
    const url = this.jobUrl?.value?.trim();
    if (!url || !this.isValidUrl(url)) {
      this.urlError = 'Please enter a valid URL';
      return;
    }

    this.extractingUrl = true;
    this.urlError = null;

    this.http
      .post<{ description?: string; error?: string }>('/api/extract-job-description', { url })
      .subscribe({
        next: (res) => {
          this.extractingUrl = false;
          if (res.description?.trim()) {
            this.tailorForm.patchValue({ jobDescription: res.description.trim() });
          } else {
            this.urlError = res.error || 'No description found';
          }
        },
        error: () => {
          this.extractingUrl = false;
          this.urlError = 'Failed to extract. Paste manually.';
        },
      });
  }

  private isValidUrl(str: string): boolean {
    try {
      return !!new URL(str);
    } catch {
      return false;
    }
  }

  onSubmit(): void {
    if (this.tailorForm.invalid || !this.resumeId || !this.targetTitle?.trim()) {
      this.tailorForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;

    const payload = {
      resumeId: this.resumeId!,
      resumeTitle: this.targetTitle!.trim(),
      jobDescription: this.jobDescription?.value.trim() || '',
    };

    this.resumeService.tailorResume(payload).subscribe({
      next: (response: any) => {
        this.isLoading = false;
        this.previewData = response.preview;
      },
      error: (err) => {
        this.isLoading = false;
        this.errorMessage = err.error?.error || 'Tailoring failed. Try again.';
      },
    });
  }

  hasChange(id: string): boolean {
    return !!this.previewData?.changes?.find((c: any) => c.id === id);
  }

  isAccepted(id: string): boolean {
    return this.acceptedChanges.has(id);
  }

  isAddedSkill(skill: string): boolean {
    return !!this.previewData?.changes?.find(
      (c: any) => c.section === 'skills' && c.type === 'added' && c.new === skill,
    );
  }

  isAcceptedSkill(skill: string): boolean {
    return (
      this.isAddedSkill(skill) &&
      this.previewData?.changes?.some(
        (c: any) =>
          c.section === 'skills' &&
          c.type === 'added' &&
          c.new === skill &&
          this.acceptedChanges.has(c.id),
      )
    );
  }

  isBulletChanged(expIdx: number, bulletIdx: number): boolean {
    return (
      this.previewData?.changes?.some(
        (c: any) =>
          c.section === 'experience' && c.experienceIndex === expIdx && c.bulletIndex === bulletIdx,
      ) ?? false
    );
  }

  isBulletAccepted(expIdx: number, bulletIdx: number): boolean {
    return (
      this.previewData?.changes?.some(
        (c: any) =>
          c.section === 'experience' &&
          c.experienceIndex === expIdx &&
          c.bulletIndex === bulletIdx &&
          this.acceptedChanges.has(c.id),
      ) ?? false
    );
  }

  getBulletChangeId(expIdx: number, bulletIdx: number): string | null {
    const change = this.previewData?.changes?.find(
      (c: any) =>
        c.section === 'experience' && c.experienceIndex === expIdx && c.bulletIndex === bulletIdx,
    );
    return change ? change.id : null;
  }

  acceptChange(id: string | null) {
    if (!id) return;
    this.acceptedChanges.add(id);
  }

  declineChange(id: string | null) {
    if (!id) return;
    const change = this.previewData.changes.find((c: any) => c.id === id);
    if (!change) return;

    if (change.section === 'professionalSummary') {
      this.previewData.resume.professionalSummary = change.original || null;
    } else if (change.section === 'skills' && change.type === 'added') {
      this.previewData.resume.skills = this.previewData.resume.skills.filter(
        (s: string) => s !== change.new,
      );
    } else if (
      change.section === 'experience' &&
      change.experienceIndex !== undefined &&
      change.bulletIndex !== undefined
    ) {
      const exp = this.previewData.resume.experience[change.experienceIndex];
      if (exp && exp.description[change.bulletIndex] !== undefined) {
        exp.description[change.bulletIndex] = change.original || '';
      }
    }

    this.acceptedChanges.delete(id);
  }

  editChange(id: string | null) {
    if (!id) return;
    const change = this.previewData.changes.find((c: any) => c.id === id);
    if (!change) return;
    this.editingChangeId = id;
    this.editingValue = change.new || '';
  }

  saveEdit() {
    if (!this.editingChangeId) return;
    const change = this.previewData.changes.find((c: any) => c.id === this.editingChangeId);
    if (!change) return;

    const newValue = this.editingValue.trim();
    change.new = newValue;

    if (change.section === 'professionalSummary') {
      this.previewData.resume.professionalSummary = newValue;
    } else if (change.section === 'skills') {
      const idx = this.previewData.resume.skills.indexOf(change.new);
      if (idx !== -1) this.previewData.resume.skills[idx] = newValue;
    } else if (
      change.section === 'experience' &&
      change.experienceIndex !== undefined &&
      change.bulletIndex !== undefined
    ) {
      const exp = this.previewData.resume.experience[change.experienceIndex];
      if (exp) exp.description[change.bulletIndex] = newValue;
    }

    this.acceptedChanges.add(this.editingChangeId);
    this.cancelEdit();
  }

  cancelEdit() {
    this.editingChangeId = null;
    this.editingValue = '';
  }

  backToForm() {
    this.previewData = null;
  }

  saveTailoredResume() {
    const { _id, ...cleanContent } = this.previewData.resume;

    const payload = {
      title: this.previewData.targetTitle,
      extractedContent: cleanContent,
    };

    this.resumeService.createResume(payload).subscribe({
      next: (res) => {
        this.successMessage = res.message;
        setTimeout(() => {
          this.router.navigate(['']);
        }, 2000);
      },
      error: () => {
        this.errorMessage = 'Failed to save. Please try again.';
      },
    });
  }

  cancel(): void {
    this.router.navigate(['']);
  }
}
