// Dashboard
export interface DashboardSummaryResponse {
  pendingVisasCount: number;
  underReviewVisasCount: number;
  pendingVfsCount: number;
  processingVfsCount: number;
  pendingHolidaysCount: number;
  processingHolidaysCount: number;
  pendingUnassignedCount?: number;
  myOperationsCount?: number;
  completedTodayCount?: number;
}

// Operational Work Assignments
export interface OperationalAssignmentResponse {
  id: number;
  entityType: string;
  entityId: number;
  entityDocumentNumber?: string | null;
  assignedToUserId: number;
  assignedToUserName: string;
  assignedAt: string;
  completedByUserId?: number | null;
  completedByUserName?: string | null;
  completedAt?: string | null;
  status: string;
  lastModifiedByUserId: number;
  lastModifiedByUserName: string;
  lastModifiedAt: string;
  remarks?: string | null;
  groupClaimedAssignments?: OperationalAssignmentResponse[] | null;
}

export interface OperationalAssignmentHistoryResponse {
  id: number;
  assignmentId: number;
  action: string;
  performedByUserId: number;
  performedByUserName: string;
  performedAt: string;
  oldAssignedUserId?: number | null;
  oldAssignedUserName?: string | null;
  newAssignedUserId?: number | null;
  newAssignedUserName?: string | null;
  reason?: string | null;
}

export interface MyAssignmentsSummaryResponse {
  totalActiveCount: number;
  assignments: OperationalAssignmentResponse[];
}

export interface ClaimAssignmentRequest {
  entityType: string;
  entityId: number;
  entityDocumentNumber?: string | null;
  remarks?: string | null;
}

export interface AdminAssignRequest {
  entityType: string;
  entityId: number;
  entityDocumentNumber?: string | null;
  targetUserId: number;
  remarks?: string | null;
}

export interface OperatorActiveItemResponse {
  assignmentId: number;
  entityType: string;
  entityId: number;
  entityDocumentNumber?: string | null;
  assignedAt: string;
  remarks?: string | null;
}

export interface OperatorWorkloadOverviewResponse {
  userId: number;
  name: string;
  email: string;
  userType: string;
  isActive: boolean;
  visaActive: number;
  visaLimit: number;
  vfsActive: number;
  vfsLimit: number;
  holidayActive: number;
  holidayLimit: number;
  completedTodayCount: number;
  activeItems: OperatorActiveItemResponse[];
}

// Generic pagination envelope
export interface PagedResponse<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
}

// Visa Applications
export interface VisaApplicationSummaryResponse {
  id: number;
  documentNumber?: string | null;
  headName: string | null;
  salesmanName?: string | null;
  visaPackName: string | null;
  countryName?: string | null;
  country?: string | null;
  passportNumber?: string | null;
  passportNo?: string | null;
  govtId?: string | null;
  govtTrackingId?: string | null;
  applicantFirstName?: string | null;
  applicantFirstNames?: string | null;
  applicantNames?: string | null;
  clientType: string;
  processingStatus: string;
  paymentStatus: string;
  payableAmount: number;
  profit: number;
  applicantCount: number;
  createdAt: string | null;
  updatedAt?: string | null;
  visaDocument?: string | null;
  narration?: string | null;
  visaGroupId?: string | null;
  groupTotalCount?: number | null;
  groupSequence?: number | null;
  isGroupVisa?: boolean;
}

export interface VisaApplicantResponse {
  id: number;
  prefix: string;
  fName: string;
  lName: string;
  dob: string;
  nationality: string;
  careOf: string;
  contactNo: string;
  emailId: string;
  passportNo: string;
  iqamaHotelNo?: string | null;
  payableAmount: number;
  expectedSupplierCost: number;
  profit: number;
  isInhouse: boolean;
  paymentMethod: string;
  paymentStatus: string;
  paymentProof: string | null;
  paymentReference: string | null;
  bankId: number | null;
  bankName: string | null;
  passportCopy?: string | null;
  bankDoc?: string | null;
  govtFeeReference?: string | null;
}

export interface GovtFeeDetailResponse {
  id: number;
  amount: number;
  description?: string | null;
  paymentReference?: string | null;
  transaction_no?: string | null;
  status?: string | null;
  paymentProof?: string | null;
  supplierId?: number | null;
  supplier_id?: number | null;
  supplierName?: string | null;
  sourceBankId?: number | null;
  sourceBankName?: string | null;
  govt_fee_description?: string | null;
  accountsPaymentId?: number | null;
  accounts_payment_id?: number | null;
  createdAt?: string | null;
}

export interface OperationsBankOption {
  id: number;
  bankName: string;
  accountNumber: string;
  currentBalance: number;
}

export interface VisaGroupSiblingResponse {
  id: number;
  documentNumber: string;
  groupSequence?: number | null;
  applicantName?: string | null;
  passportNo?: string | null;
  processingStatus: string;
  payableAmount: number;
}

export interface VisaApplicationDetailResponse {
  id: number;
  documentNumber?: string | null;
  userId: number;
  salesmanName?: string | null;
  countryId: number;
  countryName?: string | null;
  visaPackId: number;
  visaPackName: string | null;
  clientType: string;
  agent: string | null;
  agentId: number | null;
  headId: number | null;
  headName: string | null;
  processingStatus: string;
  paymentStatus: string;
  visaDocument: string | null;
  approvalNote: string | null;
  rejectionDocument: string | null;
  rejectionNote: string | null;
  refundNote: string | null;
  payableAmount: number;
  expectedSupplierCost: number;
  profit: number;
  supplierId: number | null;
  supplierName: string | null;
  rejectionFee: number;
  createdAt: string | null;
  updatedAt: string | null;
  lastPortalCheckedAtUtc?: string | null;
  lastPortalCheckedByName?: string | null;
  nextPortalCheckAtUtc?: string | null;
  canLogGovtPortalCheck?: boolean;
  isDealClosed?: boolean;
  operationClosed?: boolean;
  operation_closed?: boolean;
  documentRequestNote?: string | null;
  paymentMethod?: string | null;
  paymentMode?: string | null;
  narration?: string | null;
  visaGroupId?: string | null;
  groupTotalCount?: number | null;
  groupSequence?: number | null;
  isGroupVisa?: boolean;
  groupSiblings?: VisaGroupSiblingResponse[];
  govtFees?: GovtFeeDetailResponse[];
  applicants: VisaApplicantResponse[];
}

// VFS Appointments
export interface VfsAppointmentSummaryResponse {
  id: number;
  documentNumber?: string | null;
  headName: string | null;
  name: string;
  country: string;
  visaType: string;
  paymentStatus: string;
  processingStatus: string;
  payableAmount: number;
  profit: number;
  appointmentDate: string | null;
  createdAt: string | null;
  updatedAt?: string | null;
  isDealClosed?: boolean;
  operationClosed?: boolean;
  operation_closed?: boolean;
}

export interface VfsAppointmentDetailResponse {
  id: number;
  documentNumber?: string | null;
  createdBy: number;
  salesmanName?: string | null;
  headId: number | null;
  headName: string | null;
  clientType: string | null;
  agent: string | null;
  agentId: number | null;
  prefix: string;
  name: string;
  supplier: string;
  supplierId: number | null;
  country: string;
  visaType: string;
  payableAmount: number;
  expectedSupplierCost: number;
  profit: number;
  paymentMode: string;
  paymentMethod?: string | null;
  paymentStatus: string;
  processingStatus: string;
  appointmentDate: string | null;
  appointmentTime: string | null;
  vfsReceipt: string | null;
  passportCopy: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  vfsAppId?: string | null;
  supplierName?: string | null;
  salesReturnAmount?: number | null;
  isDealClosed?: boolean;
  operationClosed?: boolean;
  operation_closed?: boolean;
  govtFees?: GovtFeeDetailResponse[];
}

// Holiday Packages
export interface HolidayPackageSummaryResponse {
  id: number;
  documentNumber?: string | null;
  headName: string | null;
  passengerName: string;
  country: string;
  days: number;
  paymentStatus: string;
  processingStatus: string;
  payableAmount: number;
  profit: number;
  createdAt: string | null;
  updatedAt?: string | null;
  isDealClosed?: boolean;
  operationClosed?: boolean;
  operation_closed?: boolean;
}

export interface HolidayPackageDetailResponse {
  id: number;
  documentNumber?: string | null;
  createdBy: number;
  salesmanName?: string | null;
  headId: number | null;
  headName: string | null;
  clientType: string | null;
  agent: string | null;
  agentId: number | null;
  prefix: string;
  passengerName: string;
  supplier: string;
  supplierId: number | null;
  supplierName?: string | null;
  holidayAppId?: string | null;
  country: string;
  days: number;
  payableAmount: number;
  expectedSupplierCost: number;
  profit: number;
  paymentMode: string;
  paymentMethod?: string | null;
  paymentStatus: string;
  processingStatus: string;
  createdAt: string | null;
  updatedAt: string | null;
  lastPortalCheckedAtUtc?: string | null;
  lastPortalCheckedByName?: string | null;
  nextPortalCheckAtUtc?: string | null;
  canLogGovtPortalCheck?: boolean;
  isDealClosed?: boolean;
  operationClosed?: boolean;
  operation_closed?: boolean;
  govtFees?: GovtFeeDetailResponse[];
  documents: HolidayPackageDocumentResponse[];
}

export interface HolidayPackageDocumentResponse {
  id: number;
  documentPath: string;
  documentType: string;
  createdAt: string | null;
}

export interface DealCancellationResponse {
  id: number;
  serviceType: 'Visa' | 'VFS' | 'Holiday' | string;
  entityId: number;
  documentNumber?: string | null;
  clientType: 'customer' | 'agent' | string;
  headId?: number | null;
  agentId?: number | null;
  recipientName: string;
  payableAmount: number;
  approvedSupplierCost: number;
  additionalDeduction: number;
  recreditAmount: number;
  reason?: string | null;
  status: 'Pending' | 'Approved' | 'Rejected' | string;
  requestedByUserId: number;
  requestedByName: string;
  requestedAt: string;
  reviewedByUserId?: number | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  salesmanName?: string | null;
}

export interface DealCancellationSummaryCounts {
  pendingCount: number;
  pendingTotalAmount: number;
  approvedCount: number;
  rejectedCount: number;
}

export interface DealCancellationListResponse {
  items: DealCancellationResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  summary: DealCancellationSummaryCounts;
}

// Application View History
export type ViewHistoryServiceType = 'Visa' | 'VFS' | 'Holiday';

export interface TrackApplicationViewRequest {
  serviceType: ViewHistoryServiceType;
  entityId: number;
  documentNumber?: string | null;
  customerName?: string | null;
  processingStatus?: string | null;
}

export interface TrackApplicationViewResponse {
  recorded: boolean;
  summaryId?: number | null;
  visitCount: number;
  lastViewedAtUtc?: string | null;
}

export interface ViewHistorySummaryItem {
  summaryId: number;
  serviceType: ViewHistoryServiceType | string;
  entityId: number;
  documentNumber?: string | null;
  passportNumber?: string | null;
  customerName?: string | null;
  lastProcessingStatus?: string | null;
  viewerUserId: number;
  viewerName: string;
  viewerRole: string;
  visitCount: number;
  firstViewedAtUtc: string;
  lastViewedAtUtc: string;
  portalCheckCount?: number;
  lastPortalCheckedAtUtc?: string | null;
}

export interface ViewHistoryEventItem {
  id: number;
  summaryId: number;
  serviceType: ViewHistoryServiceType | string;
  entityId: number;
  documentNumber?: string | null;
  passportNumber?: string | null;
  customerName?: string | null;
  viewerUserId: number;
  viewerName: string;
  viewerRole: string;
  processingStatusAtView?: string | null;
  viewedAtUtc: string;
  eventType?: string;
}

export interface ViewHistoryViewerOption {
  userId: number;
  name: string;
  role: string;
}

export interface ViewHistoryMetrics {
  totalVisits: number;
  uniqueApplicationsCount: number;
  operatorVisitsCount: number;
  receptionistVisitsCount: number;
  activeViewersCount: number;
}

export interface ViewHistorySummaryListResponse {
  items: ViewHistorySummaryItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  metrics: ViewHistoryMetrics;
  viewers: ViewHistoryViewerOption[];
}

export interface ViewHistoryEventsListResponse {
  items: ViewHistoryEventItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  metrics: ViewHistoryMetrics;
  viewers: ViewHistoryViewerOption[];
}

export interface ViewHistoryDetailEventsResponse {
  summary: ViewHistorySummaryItem;
  events: ViewHistoryEventItem[];
}
