export type Role = 'STUDENT' | 'HELPER' | 'ADMIN';

export type RequestType = 'ASSIGNMENT' | 'PROJECT';

export type RequestStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'DISCUSSION_REQUESTED'
  | 'DISCUSSION_SCHEDULED'
  | 'READY_FOR_REVIEW'
  | 'COMPLETED'
  | 'CANCELLED';

export type FileCategory = 'STUDENT_MATERIAL' | 'HELPER_MATERIAL' | 'FINAL_MATERIAL';

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors: Record<string, unknown>;
}

export interface Paginated<T> {
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  results: T[];
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone_number: string;
  role: Role;
  date_joined: string;
}

export interface Plan {
  code: 'YEARLY' | 'MONTHLY' | 'WORK_BASED';
  name: string;
  price: string | null;
  display_price: string;
  currency: string;
  billing_period: string;
  assignment_limit: number;
  project_limit: number;
  exclusive: boolean;
  requires_quote: boolean;
  summary: string;
  benefits: string[];
}

export interface Subscription {
  id: string;
  plan: Plan['code'];
  plan_name: string;
  status: 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
  start_date: string | null;
  end_date: string | null;
  assignment_limit: number;
  assignments_used: number;
  assignments_remaining: number;
  project_limit: number;
  projects_used: number;
  projects_remaining: number;
  payment_status: string;
  quoted_amount: string | null;
  is_currently_active: boolean;
  created_at: string;
}

export interface Person {
  id: number;
  display_name: string;
  email: string;
}

export interface RequestFile {
  id: string;
  original_filename: string;
  file_type: string;
  file_size: number;
  category: FileCategory;
  uploaded_by_name: string;
  download_url: string;
  created_at: string;
}

export interface RequestSummary {
  id: string;
  reference_number: string;
  title: string;
  request_type: RequestType;
  deadline: string;
  status: RequestStatus;
  status_display: string;
  priority: string;
  helper_name: string | null;
  created_at: string;
}

export interface RequestDetail extends RequestSummary {
  student: Person;
  helper: Person | null;
  description: string;
  requirements: string;
  files: RequestFile[];
  can_request_discussion: boolean;
  integrity_acknowledged: boolean;
  completed_at: string | null;
}

export interface Discussion {
  id: string;
  request: string;
  reference_number: string;
  request_title: string;
  student_name: string;
  helper_name: string | null;
  reason: string;
  status: 'REQUESTED' | 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
  status_display: string;
  scheduled_at: string | null;
  duration_minutes: number;
  zoom_meeting_id: string;
  zoom_join_url: string;
  zoom_password: string;
  created_at: string;
}

export interface StudentDashboard {
  subscription: Subscription | null;
  assignments_remaining: number;
  projects_remaining: number;
  active_request_count: number;
  upcoming_deadlines: RequestSummary[];
  recent_requests: RequestSummary[];
  earliest_deadline: string;
  integrity_notice: string;
}

export interface HelperDashboard {
  assigned_count: number;
  upcoming_deadlines: RequestSummary[];
  requires_action: RequestSummary[];
}
