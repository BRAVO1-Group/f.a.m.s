import {
  getStoredActivities,
  getStoredInternships,
  getStoredSupervisors,
  milestones,
  profiles,
} from "@/lib/mock-data";
import type { AppRole } from "@/lib/auth";

export type NotificationSeverity = "critical" | "warning" | "info";

export type AppNotification = {
  id: string;
  title: string;
  description: string;
  severity: NotificationSeverity;
  category: string;
  timestamp: string;
  href: string;
  actionLabel: string;
};

const READ_KEY = "internflow_notifications_read";
const DISMISSED_KEY = "internflow_notifications_dismissed";

function scopedKey(key: string, role: AppRole, userId?: string): string {
  return `${key}:${role}:${userId ?? "anonymous"}`;
}

function readIdSet(key: string): Set<string> {
  try {
    if (typeof window !== "undefined") {
      const raw = sessionStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((v): v is string => typeof v === "string"));
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return new Set();
}

function writeIdSet(key: string, ids: Set<string>) {
  try {
    if (typeof window !== "undefined") {
      sessionStorage.setItem(key, JSON.stringify(Array.from(ids)));
      window.dispatchEvent(new Event("internflow-notifications-change"));
    }
  } catch {
    // ignore storage errors
  }
}

export function getReadNotificationIds(role: AppRole, userId?: string): Set<string> {
  return readIdSet(scopedKey(READ_KEY, role, userId));
}

export function getDismissedNotificationIds(role: AppRole, userId?: string): Set<string> {
  return readIdSet(scopedKey(DISMISSED_KEY, role, userId));
}

export function markNotificationAsRead(id: string, role: AppRole, userId?: string) {
  const key = scopedKey(READ_KEY, role, userId);
  const set = readIdSet(key);
  if (!set.has(id)) {
    set.add(id);
    writeIdSet(key, set);
  }
}

export function markAllNotificationsAsRead(ids: string[], role: AppRole, userId?: string) {
  const key = scopedKey(READ_KEY, role, userId);
  const set = readIdSet(key);
  ids.forEach((id) => set.add(id));
  writeIdSet(key, set);
}

export function dismissNotification(id: string, role: AppRole, userId?: string) {
  const key = scopedKey(DISMISSED_KEY, role, userId);
  const set = readIdSet(key);
  if (!set.has(id)) {
    set.add(id);
    writeIdSet(key, set);
  }
}

export function resetDismissedNotifications(role: AppRole, userId?: string) {
  writeIdSet(scopedKey(DISMISSED_KEY, role, userId), new Set());
}

function getStudentName(studentId: string): string {
  return profiles.find((p) => p.id === studentId)?.full_name ?? "Assigned Student";
}

function getStudentsAssignedToSupervisor(
  role: "supervisor" | "university_supervisor",
  userId: string | undefined,
  internships: ReturnType<typeof getStoredInternships>,
): Set<string> {
  if (!userId) return new Set();

  const type = role === "supervisor" ? "organization" : "university";
  const supervisor = getStoredSupervisors().find(
    (candidate) => candidate.user_id === userId && candidate.type === type,
  );
  if (!supervisor) return new Set();

  return new Set(
    internships
      .filter((internship) =>
        role === "supervisor"
          ? internship.supervisor_id === supervisor.id
          : internship.academic_supervisor_id === supervisor.id,
      )
      .map((internship) => internship.student_id),
  );
}

function getStudentsAtUniversity(
  userId: string | undefined,
  internships: ReturnType<typeof getStoredInternships>,
): Set<string> {
  if (!userId) return new Set();

  const institution = profiles.find((profile) => profile.id === userId)?.institution;
  if (!institution) return new Set();

  const institutionalStudents = new Set(
    profiles.filter((profile) => profile.institution === institution).map((profile) => profile.id),
  );

  return new Set(
    internships
      .filter((internship) => institutionalStudents.has(internship.student_id))
      .map((internship) => internship.student_id),
  );
}

export function getNotificationsForRole(role: AppRole, userId?: string): AppNotification[] {
  const items: AppNotification[] = [];
  const internships = getStoredInternships();
  const activities = getStoredActivities();

  if (role === "system_admin") {
    items.push({
      id: "rbac-audit-check",
      title: "RBAC Permissions Matrix Active",
      description:
        "Review role privileges and accreditation export permissions for the current term.",
      severity: "info",
      category: "Governance",
      timestamp: "This week",
      href: "/rbac",
      actionLabel: "Open RBAC",
    });
  } else if (role === "uni_admin") {
    const universityStudents = getStudentsAtUniversity(userId, internships);
    const universityInternships = internships.filter((internship) =>
      universityStudents.has(internship.student_id),
    );
    const missingAcademic = universityInternships.filter((i) => !i.academic_supervisor_id);
    missingAcademic.forEach((intern) => {
      const studentName = getStudentName(intern.student_id);
      items.push({
        id: `missing-academic-${intern.student_id}`,
        title: "Missing University Supervisor",
        description: `${studentName} has no assigned University Supervisor for defense clearance.`,
        severity: "critical",
        category: "Supervisor Pairing",
        timestamp: "Action required",
        href: "/assignments",
        actionLabel: "Assign Supervisor",
      });
    });

    const missingOrg = universityInternships.filter((i) => !i.supervisor_id);
    missingOrg.forEach((intern) => {
      const studentName = getStudentName(intern.student_id);
      items.push({
        id: `missing-org-${intern.student_id}`,
        title: "Missing Host Field Supervisor",
        description: `${studentName} still needs a designated host field supervisor.`,
        severity: "warning",
        category: "Supervisor Pairing",
        timestamp: "Action required",
        href: "/assignments",
        actionLabel: "Pair Supervisor",
      });
    });

    if (universityStudents.has("student-4")) {
      items.push({
        id: "cohort-attendance-risk-student-4",
        title: "Cohort Attendance Risk",
        description:
          "Kevin Kiprono has logged 18 of 60 required attachment days and is flagged as at risk.",
        severity: "critical",
        category: "Attendance",
        timestamp: "Today",
        href: "/admin",
        actionLabel: "Review Placement",
      });
    }

    const pendingLogs = activities.filter(
      (activity) => universityStudents.has(activity.student_id) && activity.status === "submitted",
    );
    if (pendingLogs.length > 0) {
      items.push({
        id: `cohort-pending-logs-${pendingLogs.length}`,
        title: `${pendingLogs.length} Logbook ${pendingLogs.length === 1 ? "Entry" : "Entries"} Awaiting Sign-Off`,
        description:
          "Student submissions across active placements are awaiting supervisor verification.",
        severity: "warning",
        category: "Logbook Compliance",
        timestamp: "Active",
        href: "/admin",
        actionLabel: "View Placements",
      });
    }
  } else if (role === "supervisor" || role === "university_supervisor") {
    const assignedStudents = getStudentsAssignedToSupervisor(role, userId, internships);
    const pendingLogs = activities.filter(
      (activity) => assignedStudents.has(activity.student_id) && activity.status === "submitted",
    );
    if (pendingLogs.length > 0) {
      const latest = pendingLogs[0]!;
      items.push({
        id: `${role}-pending-logs-${pendingLogs.length}`,
        title: `${pendingLogs.length} Pending Logbook ${pendingLogs.length === 1 ? "Submission" : "Submissions"}`,
        description: `Latest: "${latest.title}" by ${getStudentName(latest.student_id)} awaiting sign-off.`,
        severity: "critical",
        category: "Review Queue",
        timestamp: latest.activity_date,
        href: "/review",
        actionLabel: "Review Queue",
      });
    }

    const corrections = activities.filter(
      (activity) =>
        assignedStudents.has(activity.student_id) && activity.status === "needs_correction",
    );
    if (corrections.length > 0) {
      items.push({
        id: `${role}-corrections-${corrections.length}`,
        title: `${corrections.length} Revision ${corrections.length === 1 ? "Request" : "Requests"} Open`,
        description: "Waiting on intern updates for entries flagged for correction.",
        severity: "warning",
        category: "Revisions",
        timestamp: "In progress",
        href: "/review",
        actionLabel: "Inspect",
      });
    }

    if (assignedStudents.size > 0) {
      const isHostSupervisor = role === "supervisor";
      items.push({
        id: `${role}-evaluation-reminder`,
        title: isHostSupervisor
          ? "Host Supervisor Evaluation Reminder"
          : "Academic Assessment Reminder",
        description: isHostSupervisor
          ? "Finalize competency scores and Host Field Supervisor remarks for your assigned interns."
          : "Review competency scores and submit academic assessments for your assigned interns.",
        severity: "info",
        category: "Evaluations",
        timestamp: "Upcoming",
        href: "/evaluations",
        actionLabel: isHostSupervisor ? "Open Evaluations" : "Open Assessments",
      });
    }
  } else if (role === "student" && userId) {
    const studentActivities = activities.filter((a) => a.student_id === userId);

    const needsCorrection = studentActivities.filter((a) => a.status === "needs_correction");
    needsCorrection.forEach((act) => {
      items.push({
        id: `student-correction-${act.id}`,
        title: "Revision Requested on Log Entry",
        description: `"${act.title}" needs updates based on your supervisor's feedback.`,
        severity: "critical",
        category: "Logbook",
        timestamp: act.activity_date,
        href: "/logbook",
        actionLabel: "Update Entry",
      });
    });

    const submitted = studentActivities.filter((a) => a.status === "submitted");
    if (submitted.length > 0) {
      items.push({
        id: `student-pending-review-${submitted.length}`,
        title: `${submitted.length} ${submitted.length === 1 ? "Entry" : "Entries"} Awaiting Approval`,
        description:
          "Your recent logbook submissions are in your Host Field Supervisor's review queue.",
        severity: "info",
        category: "Logbook",
        timestamp: "In review",
        href: "/logbook",
        actionLabel: "View Logbook",
      });
    }

    const activeMilestone = milestones.find(
      (m) => m.student_id === userId && m.status === "in_progress",
    );

    if (activeMilestone) {
      const remaining = activeMilestone.tasks.filter((t) => !t.completed).length;
      if (remaining > 0) {
        items.push({
          id: `student-milestone-${activeMilestone.id}`,
          title: `${remaining} Milestone ${remaining === 1 ? "Deliverable" : "Deliverables"} Remaining`,
          description: `${activeMilestone.phase}: ${activeMilestone.title} (${activeMilestone.target_week}).`,
          severity: "warning",
          category: "Milestones",
          timestamp: activeMilestone.target_week,
          href: "/milestones",
          actionLabel: "View Roadmap",
        });
      }
    }

    if (
      internships.some(
        (internship) => internship.student_id === userId && internship.status === "active",
      )
    ) {
      items.push({
        id: "student-attendance-checkin",
        title: "Daily Shift & Logbook Reminder",
        description: "Remember to record your clock-out and submit today's activity summary.",
        severity: "info",
        category: "Attendance",
        timestamp: "Today",
        href: "/attendance",
        actionLabel: "Attendance",
      });
    }
  }

  return items;
}
