import { seedReports, seedTeams } from './mockData.js';
import { isSupabaseConfigured, supabase } from './supabaseClient.js';

let demoReports = structuredClone(seedReports);

const displayEnum = (value = '') => {
  const label = String(value).replaceAll('_', ' ').toLowerCase();
  return label ? label[0].toUpperCase() + label.slice(1) : '';
};
const databaseEnum = (value = '') => String(value).trim().toLowerCase().replace(/\s+/g, '_');
const coordinateOrNull = (value) => {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};
const shortTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const dateOnly = (item) => new Date(item.getFullYear(), item.getMonth(), item.getDate()).getTime();
  const daysAgo = Math.round((dateOnly(new Date()) - dateOnly(date)) / 86400000);
  const time = date.toLocaleTimeString('en-PK', { hour: 'numeric', minute: '2-digit' });
  if (daysAgo === 0) return `Today, ${time}`;
  if (daysAgo === 1) return `Yesterday, ${time}`;
  return date.toLocaleString('en-PK', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
};
const displayDate = (value) => {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('en-PK', { month: 'short', day: 'numeric', year: 'numeric' });
};
const toDateColumn = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
};
const resultOrThrow = ({ data, error }, label) => {
  if (error) throw new Error(`${label}: ${error.message}`);
  return data || [];
};

function teamForCategory(category = '') {
  const value = category.toLowerCase();
  if (/drain|flood|water/.test(value)) return 'Drainage & Flooding';
  if (/signal|traffic|sign|marking/.test(value)) return 'Traffic Engineering';
  if (/utility|wire|power|cover/.test(value)) return 'Utilities & Power';
  if (/sidewalk|curb|structure|bridge/.test(value)) return 'Public Works';
  return 'Roads & Potholes';
}

async function withSignedPhotoUrls(rows, profiles) {
  return Promise.all(rows.map(async (photo) => {
    const profile = profiles.find((item) => item.id === photo.uploaded_by);
    let url = '';
    if (photo.storage_path) {
      const { data, error } = await supabase.storage.from('report-photos').createSignedUrl(photo.storage_path, 60 * 60);
      if (!error) url = data?.signedUrl || '';
    }
    return {
      ...photo,
      url,
      uploaderName: profile?.full_name || 'SafeRoute user',
      uploaderRole: String(profile?.role || '').toLowerCase(),
    };
  }));
}

export async function listReports() {
  if (!isSupabaseConfigured) return structuredClone(demoReports);

  const [reportResult, profileResult, photoResult, updateResult, messageResult, assignmentResult] = await Promise.all([
    supabase.from('reports').select('*').order('created_at', { ascending: false }),
    supabase.from('profiles').select('id, full_name, role'),
    supabase.from('report_photos').select('id, report_id, storage_path, original_filename, mime_type, byte_size, sort_order, uploaded_by, created_at').order('sort_order'),
    supabase.from('report_status_updates').select('id, report_id, status, actor_id, actor_role, actor_label, note, created_at').order('created_at'),
    supabase.from('report_messages').select('id, report_id, sender_id, sender_role, message, is_internal, created_at').eq('is_internal', true).order('created_at'),
    supabase.from('assignments').select('id, report_id, worker_id, assigned_by, due_date, status, created_at, updated_at').order('created_at'),
  ]);
  const reports = resultOrThrow(reportResult, 'Could not load reports');
  const profiles = resultOrThrow(profileResult, 'Could not load profiles');
  const photos = resultOrThrow(photoResult, 'Could not load report photos');
  const updates = resultOrThrow(updateResult, 'Could not load report history');
  const messages = resultOrThrow(messageResult, 'Could not load internal notes');
  const assignments = resultOrThrow(assignmentResult, 'Could not load assignments');
  const signedPhotos = await withSignedPhotoUrls(photos, profiles);

  return reports.map((row) => {
    const reporter = profiles.find((item) => item.id === row.reporter_id);
    const reportPhotos = signedPhotos.filter((item) => item.report_id === row.id);
    const history = updates.filter((item) => item.report_id === row.id).map((item) => ({
      status: displayEnum(item.status),
      actor: item.actor_label || profiles.find((profile) => profile.id === item.actor_id)?.full_name || displayEnum(item.actor_role) || 'SafeRoute team',
      detail: item.note || `Status changed to ${displayEnum(item.status)}.`,
      time: shortTime(item.created_at),
      createdAt: item.created_at,
    }));
    const internalNotes = messages.filter((item) => item.report_id === row.id).map((item) => ({
      author: profiles.find((profile) => profile.id === item.sender_id)?.full_name || displayEnum(item.sender_role) || 'Staff member',
      text: item.message,
      time: shortTime(item.created_at),
    }));
    const assignment = assignments.filter((item) => item.report_id === row.id).at(-1);
    const worker = profiles.find((item) => item.id === assignment?.worker_id);
    const area = row.address?.split(',').at(-1)?.trim() || 'Punjab';
    const dueAt = displayDate(assignment?.due_date);
    const status = displayEnum(row.status || 'submitted');
    const workerPhotos = reportPhotos.filter((item) => item.uploaderRole === 'worker');
    const resolution = history.filter((item) => ['Resolved', 'Closed'].includes(item.status)).at(-1);
    return {
      id: row.id,
      isLive: true,
      title: row.title || 'Untitled report',
      category: displayEnum(row.category || 'Other hazard'),
      description: row.description || '',
      location: row.address || row.directions || 'Location not provided',
      area,
      priority: displayEnum(row.priority || 'normal'),
      status,
      reporter: row.is_anonymous ? 'Anonymous reporter' : reporter?.full_name || 'Reporter',
      reporterContact: row.is_anonymous ? 'Contact details hidden' : row.contact_email || row.contact_phone || 'No contact details provided',
      reportedAt: shortTime(row.created_at),
      dueAt,
      team: teamForCategory(row.category),
      worker: worker?.full_name || '',
      workerId: worker?.id || '',
      assignmentId: assignment?.id || '',
      latitude: coordinateOrNull(row.latitude),
      longitude: coordinateOrNull(row.longitude),
      photoLabel: reportPhotos[0]?.original_filename || `${row.title || 'Report'} photo`,
      photos: reportPhotos,
      evidencePhotos: workerPhotos,
      completionNote: resolution?.detail || '',
      overdue: Boolean(assignment?.due_date && new Date(`${assignment.due_date}T23:59:59`) < new Date() && !['Resolved', 'Closed'].includes(status)),
      timeline: history.length ? history : [{ status, actor: 'SafeRoute', detail: 'Report received.', time: shortTime(row.created_at) }],
      internalNotes,
    };
  });
}

export async function listTeams() {
  return structuredClone(seedTeams);
}

export async function listWorkers() {
  if (!isSupabaseConfigured) {
    return ['Ayesha Malik', 'Bilal Khan', 'Faraz Hussain', 'Usman Tariq', 'Naveed Akhtar', 'Sadia Iqbal']
      .map((full_name, index) => ({ id: `demo-worker-${index + 1}`, full_name, role: 'worker' }));
  }
  const { data, error } = await supabase.from('profiles').select('id, full_name, role').order('full_name');
  if (error) throw new Error(`Could not load workers: ${error.message}`);
  return (data || []).filter((profile) => String(profile.role).toLowerCase() === 'worker');
}

export async function patchReport(reportId, patch, actor) {
  if (!isSupabaseConfigured) {
    demoReports = demoReports.map((report) => report.id === reportId ? { ...report, ...structuredClone(patch) } : report);
    return structuredClone(demoReports.find((report) => report.id === reportId));
  }

  const { data: userResult, error: userError } = await supabase.auth.getUser();
  if (userError || !userResult?.user) throw new Error('Sign in with an administrator account before changing reports.');
  const user = userResult.user;
  const reportChanges = {};
  if (Object.hasOwn(patch, 'priority')) reportChanges.priority = databaseEnum(patch.priority);
  if (Object.hasOwn(patch, 'status')) reportChanges.status = databaseEnum(patch.status);
  if (Object.keys(reportChanges).length) {
    reportChanges.updated_at = new Date().toISOString();
    const { data, error } = await supabase.from('reports').update(reportChanges).eq('id', reportId).select('id').maybeSingle();
    if (error) throw new Error(`Could not update the report: ${error.message}`);
    if (!data) throw new Error('No report was updated. Check the admin update policy for reports.');
  }

  if (Object.hasOwn(patch, 'worker')) {
    const workers = await listWorkers();
    const selectedWorker = workers.find((item) => item.full_name === patch.worker);
    if (patch.worker && !selectedWorker) throw new Error('The selected worker is not in profiles with role "worker".');
    if (!selectedWorker) throw new Error('Choose a worker before saving an assignment.');
    const { data: currentAssignments, error: currentAssignmentError } = await supabase
      .from('assignments').select('id').eq('report_id', reportId).order('created_at', { ascending: false }).limit(1);
    if (currentAssignmentError) throw new Error(`Could not check the current assignment: ${currentAssignmentError.message}`);
    const assignment = {
      report_id: reportId,
      worker_id: selectedWorker.id,
      assigned_by: user.id,
      due_date: toDateColumn(patch.dueAt),
      status: databaseEnum(patch.status || 'assigned'),
      updated_at: new Date().toISOString(),
    };
    const existingAssignment = currentAssignments?.[0];
    const request = existingAssignment
      ? supabase.from('assignments').update(assignment).eq('id', existingAssignment.id).select('id').maybeSingle()
      : supabase.from('assignments').insert({ id: `ASG-${crypto.randomUUID()}`, ...assignment }).select('id').maybeSingle();
    const { data, error } = await request;
    if (error) throw new Error(`Could not save the assignment: ${error.message}`);
    if (!data) throw new Error('No assignment was saved. Check the admin assignment policy.');
  }

  const newHistory = patch.timeline?.at(-1);
  if (newHistory?.detail) {
    const { error } = await supabase.from('report_status_updates').insert({
      report_id: reportId,
      status: databaseEnum(newHistory.status || patch.status || 'submitted'),
      actor_id: user.id,
      actor_role: 'admin',
      actor_label: actor?.full_name || user.user_metadata?.full_name || user.email || 'Administrator',
      note: newHistory.detail,
    });
    if (error) throw new Error(`The report changed, but its history entry was not saved: ${error.message}`);
  }

  if (patch.internalNotes?.length) {
    const newNote = patch.internalNotes.at(-1);
    const { error } = await supabase.from('report_messages').insert({
      report_id: reportId,
      sender_id: user.id,
      sender_role: 'admin',
      message: newNote.text,
      is_internal: true,
    });
    if (error) throw new Error(`The internal note was not saved: ${error.message}`);
  }

  const refreshedReports = await listReports();
  const refreshed = refreshedReports.find((report) => report.id === reportId);
  return refreshed ? { ...refreshed, ...patch } : null;
}
