import { Routes } from '@angular/router';
import { ResumeUpload } from './pages/my-resume/my-resume';
import { Login } from './pages/auth/login/login';
import { authGuard } from './services/guards/auth-guard';
import { ResumePreviewComponent } from './pages/my-resume/resume-preview/resume-preview';
import { EditResume } from './pages/my-resume/edit-resume/edit-resume';
import { TailorResumeComponent } from './pages/my-resume/tailor-resume/tailor-resume';

export const routes: Routes = [
  { path: 'login', component: Login },
  { path: '', component: ResumeUpload, canActivate: [authGuard] },
  { path: 'preview-resume', component: ResumePreviewComponent, canActivate: [authGuard] },
  { path: 'edit-resume', component: EditResume, canActivate: [authGuard] },
  { path: 'tailor-resume', component: TailorResumeComponent, canActivate: [authGuard] },
];
