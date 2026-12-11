import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertCircle, AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight,
  CalendarClock, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, Clock3, Download, FileText, Filter, Flag, Gauge, HardHat, LayoutDashboard,
  ListFilter, Map as MapIcon, MapPin, Menu, MessageSquareText, MoreHorizontal, Plus, Search,
  Settings2, ShieldCheck, SlidersHorizontal, Users, X, LogOut,
} from 'lucide-react';
import { listReports, listTeams, listWorkers, patchReport } from './data/reportRepository.js';
import { seedActivity, seedCategorySettings } from './data/mockData.js';
import OpenStreetMap, { hasMapCoordinates } from './components/OpenStreetMap.jsx';
import saferouteLogo from './assets/saferoute-logo.png';
import AdminSignIn from './components/AdminSignIn.jsx';
import { getAdminProfile, isSupabaseConfigured, supabase } from './data/supabaseClient.js';

const navItems = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Workspace' },
  { key: 'reports', label: 'Reports', icon: FileText, badge: 'needsReview', group: 'Workspace' },
  { key: 'map', label: 'Map view', icon: MapIcon, group: 'Workspace' },
  { key: 'assignments', label: 'Assignments', icon: HardHat, group: 'Workspace' },
  { key: 'teams', label: 'Workers', icon: Users, group: 'Manage' },
  { key: 'analytics', label: 'Analytics', icon: Gauge, group: 'Manage' },
  { key: 'settings', label: 'Categories & rules', icon: Settings2, group: 'Manage' },
  { key: 'activity', label: 'Activity log', icon: Activity, group: 'Manage' },
];

const mobileNavItems = [
  { key: 'overview', label: 'Home', icon: LayoutDashboard },
  { key: 'reports', label: 'Reports', icon: FileText },
  { key: 'map', label: 'Map', icon: MapIcon },
  { key: 'assignments', label: 'Work', icon: HardHat },
];

const pageTitles = {
  overview: ['Operations overview', 'A clear view of the reports and work that need attention.'],
  reports: ['Report queue', 'Review incoming hazards, prioritize the work, and keep each report moving.'],
  map: ['Report map', 'See active reports across the service area and open any pin for details.'],
  assignments: ['Assignments', 'Monitor crew workload and the progress of assigned work.'],
  teams: ['Worker accounts', 'View worker profiles and the active reports assigned to each account.'],
  analytics: ['Performance & analytics', 'Track response times, resolution progress, and recurring hazards.'],
  settings: ['Categories & rules', 'Set default priorities, response targets, and the team responsible for each hazard type.'],
  activity: ['Activity log', 'A record of the latest report and assignment updates.'],
};

const priorityOptions = ['Critical', 'High', 'Normal', 'Low'];
const statusOptions = ['Submitted', 'Under review', 'Needs information', 'Assigned', 'In progress', 'Resolved', 'Closed', 'Duplicate', 'Rejected', 'Reopened'];
const openStatus = (status) => !['Resolved', 'Closed', 'Duplicate', 'Rejected'].includes(status);

function getCounts(reports) {
  return {
    open: reports.filter((report) => openStatus(report.status)).length,
    urgent: reports.filter((report) => openStatus(report.status) && ['Critical', 'High'].includes(report.priority)).length,
    urgentNew: reports.filter((report) => report.status === 'Submitted' && ['Critical', 'High'].includes(report.priority)).length,
    overdue: reports.filter((report) => openStatus(report.status) && report.overdue).length,
    resolved: reports.filter((report) => ['Resolved', 'Closed'].includes(report.status)).length,
    review: reports.filter((report) => ['Submitted', 'Under review'].includes(report.status)).length,
  };
}

function activityFromReports(reports) {
  return reports.flatMap((report) => report.timeline.map((item, index) => ({
    id: `${report.id}-${item.createdAt || index}`,
    type: item.status === 'Submitted' ? 'report' : /assign/i.test(item.detail) ? 'assignment' : 'status',
    reportId: report.id,
    actor: item.actor,
    action: item.detail,
    time: item.time,
    createdAt: item.createdAt,
  }))).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, 12);
}

function App() {
  const [reports, setReports] = useState([]);
  const [teams, setTeams] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [adminUser, setAdminUser] = useState(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [authError, setAuthError] = useState('');
  const [dataLoading, setDataLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [activePage, setActivePage] = useState('overview');
  const [selectedId, setSelectedId] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [filterStatus, setFilterStatus] = useState('All statuses');
  const [filterPriority, setFilterPriority] = useState('All priorities');
  const [filterCategory, setFilterCategory] = useState('All categories');
  const [filterArea, setFilterArea] = useState('All areas');
  const [filterTeam, setFilterTeam] = useState('All teams');
  const [filterDate, setFilterDate] = useState('All dates');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [reasonDialog, setReasonDialog] = useState(null);
  const [reasonSaving, setReasonSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [activity, setActivity] = useState(seedActivity);
  const [categorySettings, setCategorySettings] = useState(seedCategorySettings);
  const [dateRange, setDateRange] = useState('Last 7 days');
  const syncSession = useCallback(async (session) => {
    if (!session?.user) {
      setAdminUser(null);
      setAuthReady(true);
      return;
    }
    setAuthReady(false);
    setAuthError('');
    try {
      const profile = await getAdminProfile(session.user.id);
      if (!profile || String(profile.role).toLowerCase() !== 'admin') {
        setAdminUser(null);
        setAuthError('This account does not have administrator access. Set its profile role to admin in Supabase.');
      } else {
        setAdminUser({ ...profile, email: session.user.email });
      }
    } catch (error) {
      setAdminUser(null);
      setAuthError(`Could not verify your administrator profile: ${error.message}`);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let alive = true;
    const applySession = (session) => { if (alive) void syncSession(session); };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => applySession(session), 0);
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) {
        setAuthError(`Could not read the sign-in session: ${error.message}`);
        setAuthReady(true);
        return;
      }
      applySession(data.session);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, [syncSession]);

  useEffect(() => {
    if (isSupabaseConfigured && !adminUser) {
      setReports([]);
      setTeams([]);
      setWorkers([]);
      setDataLoading(false);
      return undefined;
    }
    let alive = true;
    setDataLoading(true);
    setLoadError('');
    Promise.all([listReports(), listTeams(), listWorkers()]).then(([loadedReports, loadedTeams, loadedWorkers]) => {
      if (!alive) return;
      setReports(loadedReports);
      setTeams(loadedTeams);
      setWorkers(loadedWorkers);
      if (isSupabaseConfigured) setActivity(activityFromReports(loadedReports));
    }).catch((error) => {
      if (!alive) return;
      setLoadError(error.message || 'Could not load SafeRoute data.');
    }).finally(() => { if (alive) setDataLoading(false); });
    return () => { alive = false; };
  }, [adminUser]);

  useEffect(() => {
    if (!isSupabaseConfigured || !adminUser) return undefined;
    let alive = true;
    let refreshing = false;
    const refreshReports = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const latestReports = await listReports();
        if (!alive) return;
        setReports(latestReports);
        setActivity(activityFromReports(latestReports));
        setLoadError('');
      } catch (error) {
        if (alive) setLoadError(error.message || 'Could not refresh SafeRoute data.');
      } finally {
        refreshing = false;
      }
    };
    const timer = window.setInterval(refreshReports, 30000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [adminUser]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const counts = useMemo(() => getCounts(reports), [reports]);
  const selectedReport = reports.find((report) => report.id === selectedId);
  const filteredReports = useMemo(() => reports.filter((report) => {
    const query = searchText.trim().toLowerCase();
    const matchesQuery = !query || [report.id, report.title, report.category, report.location, report.area, report.reporter, report.team, report.worker]
      .filter(Boolean).some((value) => value.toLowerCase().includes(query));
    const matchesStatus = filterStatus === 'All statuses' || report.status === filterStatus;
    const matchesPriority = filterPriority === 'All priorities' || report.priority === filterPriority;
    const matchesCategory = filterCategory === 'All categories' || report.category === filterCategory;
    const matchesArea = filterArea === 'All areas' || report.area === filterArea;
    const matchesTeam = filterTeam === 'All teams' || report.team === filterTeam;
    const matchesDate = filterDate === 'All dates'
      || filterDate === 'Today' && report.reportedAt.startsWith('Today')
      || filterDate === 'Yesterday' && report.reportedAt.startsWith('Yesterday')
      || filterDate === 'Past 7 days';
    return matchesQuery && matchesStatus && matchesPriority && matchesCategory && matchesArea && matchesTeam && matchesDate;
  }), [reports, searchText, filterStatus, filterPriority, filterCategory, filterArea, filterTeam, filterDate]);

  const pushActivity = (report, actor, action, type = 'status') => {
    setActivity((current) => [{ id: `${Date.now()}-${Math.random()}`, type, reportId: report.id, actor, action, time: 'Just now' }, ...current]);
  };

  const saveReport = async (id, patch, event) => {
    const current = reports.find((report) => report.id === id);
    if (!current) return;
    const actorName = adminUser?.full_name || 'Ahmed Memon';
    const updatedPatch = event
      ? { ...patch, timeline: [...current.timeline, { status: patch.status || current.status, actor: actorName, detail: event, time: 'Just now' }] }
      : patch;
    try {
      const updated = await patchReport(id, updatedPatch, { full_name: actorName });
      if (!updated) return null;
      setReports((existing) => existing.map((report) => report.id === id ? updated : report));
      if (event) pushActivity(current, actorName, event, patch.status ? 'status' : 'assignment');
      return updated;
    } catch (error) {
      setToast(error.message || 'Could not save this report.');
      return null;
    }
  };

  const showPage = (key) => {
    setActivePage(key);
    setMobileNavOpen(false);
    setSelectedId(null);
  };

  const exportReports = () => {
    const columns = ['Report ID', 'Title', 'Category', 'Priority', 'Status', 'Location', 'Area', 'Team', 'Worker', 'Reported'];
    const rows = filteredReports.map((report) => [report.id, report.title, report.category, report.priority, report.status, report.location, report.area, report.team, report.worker, report.reportedAt]);
    const csv = [columns, ...rows].map((row) => row.map((value) => `"${String(value || '').replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'saferoute-reports.csv';
    anchor.click();
    URL.revokeObjectURL(url);
    setToast('Report data exported as CSV.');
  };

  const pageInfo = pageTitles[activePage];
  if (isSupabaseConfigured && !authReady) return <div className="auth-loading"><div className="auth-spinner" />Checking administrator access…</div>;
  if (isSupabaseConfigured && !adminUser) return <AdminSignIn error={authError} onSignedIn={syncSession} />;

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><img className="brand-logo" src={saferouteLogo} alt="" aria-hidden="true" /></div>
          <div className="brand-name">SafeRoute<span>ADMIN PORTAL</span></div>
        </div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {['Workspace', 'Manage'].map((group) => (
            <div className="nav-group" key={group}>
              <div className="nav-heading">{group === 'Workspace' ? 'Admin portal' : group}</div>
              {navItems.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                return <button key={item.key} className={`nav-item ${activePage === item.key ? 'nav-item-active' : ''}`} onClick={() => showPage(item.key)}>
                  <Icon size={18} strokeWidth={1.9} /><span>{item.label}</span>
                  {item.badge === 'needsReview' && counts.review > 0 && <span className="nav-count">{counts.review}</span>}
                </button>;
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="avatar avatar-small">{(adminUser?.full_name || 'Ahmed Memon').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</div>
            <div className="user-copy"><strong>{adminUser?.full_name || 'Ahmed Memon'}</strong><span>Administrator</span></div>
            <MoreHorizontal size={18} className="muted-icon" />
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="crumb"><span>SafeRoute</span><ChevronRight size={14} /><strong>{pageInfo[0]}</strong></div>
          <div className="topbar-account"><span className="topbar-role">Admin</span>{isSupabaseConfigured && <button className="sign-out-button" onClick={async () => { await supabase.auth.signOut(); setAdminUser(null); setAuthError(''); }}><LogOut size={14} /> Sign out</button>}</div>
        </header>

        <div className="content-wrap">
          <div className={`page-heading-row ${activePage === 'overview' ? 'page-heading-row-home' : ''}`}>
            <div className="page-heading-copy">
              <div className="eyebrow"><span className="eyebrow-dot" /> OPERATIONS WORKSPACE <span className="eyebrow-divider">/</span> TUESDAY, DECEMBER 8 <span className={`demo-chip ${isSupabaseConfigured ? 'connected-chip' : ''}`}>{isSupabaseConfigured ? 'CONNECTED' : 'DEMO DATA'}</span></div>
              <h1>{activePage === 'overview' ? 'Good morning, Ahmed' : pageInfo[0]}</h1>
              <p>{activePage === 'overview' ? 'Here’s what needs attention across your service area today.' : pageInfo[1]}</p>
            </div>
            <div className="heading-actions">
              <button className="button button-secondary" onClick={exportReports}><Download size={16} /> Export</button>
              {activePage !== 'overview' && <button className="button button-primary" onClick={() => showPage('reports')}><SlidersHorizontal size={16} /> Review queue</button>}
            </div>
          </div>

          {dataLoading && <div className="data-notice" role="status">Loading SafeRoute reports from Supabase…</div>}
          {loadError && <div className="data-notice data-notice-error" role="alert"><strong>Supabase data is not available.</strong><span>{loadError}</span><small>Check that the Data API is enabled and the signed-in admin has the required RLS policies.</small></div>}

          {activePage === 'overview' && <OverviewPage reports={reports} counts={counts} onSelect={setSelectedId} onNavigate={showPage} />}
          {activePage === 'reports' && <ReportsPage reports={filteredReports} allReports={reports} teams={teams} counts={counts} searchText={searchText} setSearchText={setSearchText} filterStatus={filterStatus} setFilterStatus={setFilterStatus} filterPriority={filterPriority} setFilterPriority={setFilterPriority} filterCategory={filterCategory} setFilterCategory={setFilterCategory} filterArea={filterArea} setFilterArea={setFilterArea} filterTeam={filterTeam} setFilterTeam={setFilterTeam} filterDate={filterDate} setFilterDate={setFilterDate} onSelect={setSelectedId} onReset={() => { setSearchText(''); setFilterStatus('All statuses'); setFilterPriority('All priorities'); setFilterCategory('All categories'); setFilterArea('All areas'); setFilterTeam('All teams'); setFilterDate('All dates'); }} />}
          {activePage === 'map' && <MapPage reports={reports} onSelect={setSelectedId} />}
          {activePage === 'assignments' && <AssignmentsPage reports={reports} teams={teams} onSelect={setSelectedId} />}
          {activePage === 'teams' && <WorkerAccountsPage workers={workers} reports={reports} onSelect={setSelectedId} />}
          {activePage === 'analytics' && <AnalyticsPage reports={reports} dateRange={dateRange} setDateRange={setDateRange} />}
          {activePage === 'settings' && <SettingsPage settings={categorySettings} setSettings={setCategorySettings} teams={teams} onToast={setToast} />}
          {activePage === 'activity' && <ActivityPage activity={activity} onSelect={setSelectedId} />}
        </div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="Quick navigation">
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          return <button key={item.key} type="button" className={`mobile-nav-item ${activePage === item.key ? 'mobile-nav-item-active' : ''}`} onClick={() => showPage(item.key)}>
            <Icon size={19} strokeWidth={1.9} aria-hidden="true" /><span>{item.label}</span>
          </button>;
        })}
        <button type="button" className={`mobile-nav-item ${mobileNavItems.some((item) => item.key === activePage) ? '' : 'mobile-nav-item-active'}`} onClick={() => setMobileNavOpen(true)} aria-expanded={mobileNavOpen}>
          <Menu size={19} strokeWidth={1.9} aria-hidden="true" /><span>More</span>
        </button>
      </nav>

      {selectedReport && <ReportDrawer report={selectedReport} teams={teams} workers={workers} reports={reports} connected={isSupabaseConfigured} onClose={() => setSelectedId(null)} onSave={saveReport} onToast={setToast} onReason={(type) => setReasonDialog({ type, reportId: selectedReport.id, text: '' })} />}
      {reasonDialog && <ReasonDialog dialog={reasonDialog} saving={reasonSaving} onChange={(text) => setReasonDialog((current) => ({ ...current, text }))} onClose={() => setReasonDialog(null)} onConfirm={async () => {
        if (!reasonDialog.text.trim() || reasonSaving) return;
        setReasonSaving(true);
        try {
          const report = reports.find((item) => item.id === reasonDialog.reportId);
          const nextStatus = reasonDialog.type === 'Request information' ? 'Needs information' : reasonDialog.type;
          const updated = await saveReport(reasonDialog.reportId, { status: nextStatus, resolutionReason: reasonDialog.text.trim() }, `${reasonDialog.type}: ${reasonDialog.text.trim()}`);
          if (!updated) return;
          setReasonDialog(null);
          setToast(`${report?.id} updated to ${nextStatus}.`);
        } finally {
          setReasonSaving(false);
        }
      }} />}
      {toast && <div role="status" className="toast"><CheckCircle2 size={17} />{toast}</div>}
    </div>
  );
}

function MetricCard({ label, value, change, detail, tone, icon: Icon, onClick }) {
  return <button className={`metric-card metric-${tone}`} onClick={onClick}>
    <div className="metric-top"><span>{label}</span><span className={`metric-icon metric-icon-${tone}`}><Icon size={17} /></span></div>
    <div className="metric-value-row"><strong>{value}</strong><span className="metric-change"><ArrowUpRight size={13} />{change}</span></div>
    <div className="metric-foot"><span>{detail}</span><ArrowRight size={14} /></div>
  </button>;
}

function OverviewPage({ reports, counts, onSelect, onNavigate }) {
  const queue = reports.filter((report) => openStatus(report.status)).sort((a, b) => priorityOptions.indexOf(a.priority) - priorityOptions.indexOf(b.priority)).slice(0, 4);
  const unresolved = reports.filter((report) => openStatus(report.status));
  const categoryDefinitions = [
    { category: 'Pothole', matches: /\bpotholes?\b/i },
    { category: 'Construction', matches: /\bconstruction\b/i },
    { category: 'Sign', matches: /\bsigns?\b/i },
    { category: 'Utility', matches: /\butilit(?:y|ies)\b/i },
  ];
  const receivedCategories = categoryDefinitions
    .map(({ category, matches }) => ({ category, count: reports.filter((report) => matches.test(report.category || '')).length }))
    .filter(({ count }) => count > 0);
  const categoryColors = ['#4e8ebd', '#9274b5', '#d59a26', '#459c9c', '#65a47a'];
  const maxCategoryCount = Math.max(1, ...receivedCategories.map(({ count }) => count));
  return <>
    <div className="metric-grid">
      <MetricCard label="Open reports" value={counts.open} change="12%" detail="vs. last 7 days" tone="blue" icon={FileText} onClick={() => onNavigate('reports')} />
      <MetricCard label="Critical & high" value={counts.urgent} change={`${counts.urgentNew} new`} detail="needs quick review" tone="red" icon={AlertTriangle} onClick={() => onNavigate('reports')} />
      <MetricCard label="Overdue work" value={counts.overdue} change="Needs action" detail="past target response" tone="amber" icon={Clock3} onClick={() => onNavigate('assignments')} />
      <MetricCard label="Resolved this month" value={counts.resolved} change="+18%" detail="vs. last month" tone="green" icon={CheckCircle2} onClick={() => onNavigate('analytics')} />
    </div>

    <div className="overview-grid">
      <section className="panel queue-panel">
        <div className="panel-heading">
          <div><div className="panel-title-line"><h2>Needs your attention</h2><span className="small-count">{counts.review} new</span></div><p>Start with reports that need review or assignment.</p></div>
          <button className="link-button" onClick={() => onNavigate('reports')}>View all reports <ArrowRight size={15} /></button>
        </div>
        <div className="report-table-wrap">
          <table className="report-table overview-table">
            <thead><tr><th>Report</th><th>Priority</th><th>Status</th><th>Reported</th><th aria-label="Open report" /></tr></thead>
            <tbody>{queue.map((report) => <ReportRow key={report.id} report={report} onSelect={onSelect} />)}</tbody>
          </table>
          {!queue.length && <EmptyState title="All caught up" text="There are no open reports in this sample dataset." />}
        </div>
        <div className="panel-footer"><span>Showing the latest reports in your review queue</span><button className="inline-link" onClick={() => onNavigate('reports')}>Open queue <ArrowRight size={14} /></button></div>
      </section>

      <section className="panel map-panel overview-map-panel">
        <div className="panel-heading compact-heading"><div><h2>Pinned report locations</h2><p>{unresolved.filter(hasMapCoordinates).length} locations across {unresolved.length} open reports</p></div><button className="icon-button small-icon-button" aria-label="Open report map" onClick={() => onNavigate('map')}><ArrowUpRight size={17} /></button></div>
        <MiniMap reports={unresolved} onSelect={onSelect} />
        <div className="map-footer"><span><i className="map-legend-dot dot-critical" /> Critical</span><span><i className="map-legend-dot dot-high" /> High</span><span><i className="map-legend-dot dot-normal" /> Other open</span><button onClick={() => onNavigate('map')}>View map <ArrowRight size={13} /></button></div>
      </section>

      <div className="overview-lower-grid">
      <section className="panel workload-panel">
        <div className="panel-heading compact-heading"><div><h2>Reported categories</h2><p>Problems received, grouped by category</p></div><button className="link-button" onClick={() => onNavigate('reports')}>View reports <ArrowRight size={14} /></button></div>
        <div className="workload-list">{receivedCategories.length ? receivedCategories.map(({ category, count }, index) => {
          const color = categoryColors[index % categoryColors.length];
          const ratio = Math.max(12, (count / maxCategoryCount) * 100);
          return <div className="workload-row category-workload-row" key={category}><div className="team-dot category-workload-dot" style={{ backgroundColor: color }} /><div className="workload-main"><div className="workload-copy"><strong>{category}</strong><span>{count} {count === 1 ? 'report' : 'reports'}</span></div><div className="progress-track"><i className="progress-fill" style={{ width: `${ratio}%`, backgroundColor: color }} /></div></div></div>;
        }) : <EmptyState title="No reports received yet" text="Categories will appear here when reports arrive." />}</div>
        <div className="workload-footer"><span><span className="presence-dot" />Showing categories with received reports</span><button className="inline-link" onClick={() => onNavigate('reports')}>Open report queue</button></div>
      </section>

      <section className="panel response-panel">
        <div className="panel-heading compact-heading"><div><h2>Response performance</h2><p>Average first review time</p></div><button className="period-select">7 days <ChevronDown size={13} /></button></div>
        <div className="response-number"><strong>2.4</strong><span>hours</span><span className="response-change"><ArrowDownRight size={14} />18% faster</span></div>
        <ResponseChart />
        <div className="chart-labels"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
        <div className="response-note"><span className="note-check"><Check size={13} /></span><span>On track for the <strong>4 hour</strong> first review target.</span></div>
      </section>
      </div>
    </div>
    <div className="overview-note"><ShieldCheck size={16} /><span>Reporter contact details and internal notes stay private to authorized staff.</span><button onClick={() => onNavigate('activity')}>View activity log</button></div>
  </>;
}

function ReportsPage({ reports, allReports, teams, searchText, setSearchText, filterStatus, setFilterStatus, filterPriority, setFilterPriority, filterCategory, setFilterCategory, filterArea, setFilterArea, filterTeam, setFilterTeam, filterDate, setFilterDate, onSelect, onReset }) {
  const categories = [...new Set(allReports.map((report) => report.category))]; const areas = [...new Set(allReports.map((report) => report.area))];
  return <section className="panel reports-page-panel">
    <div className="report-page-top"><div><div className="panel-title-line"><h2>All reports</h2><span className="small-count">{reports.length} shown</span></div><p>Review the details, set a priority, and route work to a team.</p></div><div className="report-page-actions"><button className="button button-secondary button-small" onClick={onReset}><X size={14} /> Clear filters</button><button className="button button-primary button-small" onClick={() => { onReset(); setFilterStatus('Submitted'); }}><AlertCircle size={15} /> New reports</button></div></div>
    <div className="filters-row">
      <label className="table-search"><Search size={16} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search reports" /></label>
      <div className="filters-spacer"><Filter size={15} /><span>Filter by</span></div>
      <select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)} aria-label="Filter by status"><option>All statuses</option>{statusOptions.map((status) => <option key={status}>{status}</option>)}</select>
      <select value={filterPriority} onChange={(event) => setFilterPriority(event.target.value)} aria-label="Filter by priority"><option>All priorities</option>{priorityOptions.map((priority) => <option key={priority}>{priority}</option>)}</select>
      <select value={filterCategory} onChange={(event) => setFilterCategory(event.target.value)} aria-label="Filter by category"><option>All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select><select value={filterArea} onChange={(event) => setFilterArea(event.target.value)} aria-label="Filter by area"><option>All areas</option>{areas.map((area) => <option key={area}>{area}</option>)}</select><select value={filterTeam} onChange={(event) => setFilterTeam(event.target.value)} aria-label="Filter by department or team"><option>All teams</option>{teams.map((team) => <option key={team.name}>{team.name}</option>)}</select><select value={filterDate} onChange={(event) => setFilterDate(event.target.value)} aria-label="Filter by report date"><option>All dates</option><option>Today</option><option>Yesterday</option><option>Past 7 days</option></select>
    </div>
    <div className="report-table-wrap full-table-wrap"><table className="report-table full-report-table"><thead><tr><th>Report</th><th>Category</th><th>Priority</th><th>Status</th><th>Assigned to</th><th>Reported</th><th aria-label="Open report" /></tr></thead><tbody>{reports.map((report) => <ReportRow key={report.id} report={report} onSelect={onSelect} full />)}</tbody></table>{!reports.length && <EmptyState title="No matching reports" text="Change or clear your filters to see more reports." />}</div>
    <div className="panel-footer"><span>Changes are temporary and reset when this page reloads.</span><span className="table-pagination">{reports.length} of {allReports.length} reports <button className="icon-button page-arrow" disabled><ChevronLeft size={15} /></button><button className="icon-button page-arrow" disabled><ChevronRight size={15} /></button></span></div>
  </section>;
}

function ReportRow({ report, onSelect, full = false }) {
  const CategoryIcon = report.category.toLowerCase().includes('traffic') || report.category.toLowerCase().includes('sign') ? Flag : report.category.toLowerCase().includes('flood') ? Activity : MapPin;
  return <tr className="report-row" onClick={() => onSelect(report.id)} tabIndex="0" onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onSelect(report.id); }}>
    <td><div className="report-cell"><div className={`category-icon category-${report.category.toLowerCase().replaceAll(/[^a-z]+/g, '-')}`}><CategoryIcon size={16} /></div><div className="report-name"><strong>{report.title}</strong><span><b>{report.id}</b><i />{report.location}</span></div></div></td>
    {full && <td><span className="category-label">{report.category}</span></td>}
    <td><PriorityPill value={report.priority} /></td><td><StatusPill value={report.status} /></td>
    {full && <td><div className="assignment-cell">{report.worker ? <><div className="mini-avatar">{report.worker.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div><span>{report.worker}</span></> : <span className="unassigned"><Users size={13} />Unassigned</span>}</div></td>}
    <td className={full ? 'reported-cell' : 'reported-cell'}>{report.reportedAt}</td><td><button className="row-open" aria-label={`Open ${report.id}`} tabIndex="-1"><ArrowUpRight size={15} /></button></td>
  </tr>;
}

function PriorityPill({ value, dot = true }) {
  return <span className={`priority-pill priority-${value.toLowerCase()}`}>{dot && <i />}{value}</span>;
}

function StatusPill({ value }) {
  const key = value.toLowerCase().replaceAll(' ', '-');
  return <span className={`status-pill status-${key}`}><i />{value}</span>;
}

function MiniMap({ reports, onSelect }) {
  return <OpenStreetMap reports={reports} onSelect={onSelect} />;
}

function MapPage({ reports, onSelect }) {
  const mappedCount = reports.filter(hasMapCoordinates).length;
  const sortedReports = [...reports].sort((a, b) => priorityOptions.indexOf(a.priority) - priorityOptions.indexOf(b.priority));
  return <div className="map-page-grid"><section className="panel large-map-panel"><div className="panel-heading"><div><h2>All report locations</h2><p>{mappedCount} of {reports.length} reports have saved coordinates</p></div><span className="small-count">{reports.length} reports</span></div><MiniMap reports={reports} onSelect={onSelect} /><div className="map-legend large-legend"><span><i className="map-legend-dot dot-critical" /> Critical priority</span><span><i className="map-legend-dot dot-high" /> High priority</span><span><i className="map-legend-dot dot-normal" /> Normal / low</span><span><i className="map-legend-dot dot-resolved" /> Resolved</span></div></section>
    <section className="panel map-side-panel"><div className="panel-heading compact-heading"><div><h2>All reports</h2><p>Sorted by priority</p></div><span className="small-count">{reports.length}</span></div><div className="map-report-list">{sortedReports.map((report) => <button className="map-report-item" key={report.id} onClick={() => onSelect(report.id)}><span className={`map-item-mark mark-${String(report.priority).toLowerCase()}`}><MapPin size={16} /></span><span className="map-item-copy"><strong>{report.title}</strong><span>{report.location}</span><em>{report.id} <PriorityPill value={report.priority} dot={false} /> {!hasMapCoordinates(report) && <span className="missing-coordinates">No coordinates</span>}</em></span><ChevronRight size={16} /></button>)}</div><div className="map-private-note"><ShieldCheck size={15} /> Reports without saved coordinates stay in the list but cannot be pinned.</div></section></div>;
}

function AssignmentsPage({ reports, teams, onSelect }) {
  const active = reports.filter((report) => openStatus(report.status) && report.team);
  return <section className="panel assignments-panel"><div className="panel-heading"><div><h2>Team assignments</h2><p>Active work grouped by responding team.</p></div><span className="small-count">{active.length} active jobs</span></div><div className="assignment-board">{teams.map((team) => {
    const jobs = active.filter((report) => report.team === team.name);
    return <div className="assignment-team" key={team.name}><div className="assignment-team-head"><div className={`team-dot team-${team.color}`} /><strong>{team.name}</strong><span>{jobs.length}</span><MoreHorizontal size={17} /></div>{jobs.length ? jobs.map((report) => <button className="job-card" key={report.id} onClick={() => onSelect(report.id)}><div className="job-card-top"><span>{report.id}</span><PriorityPill value={report.priority} dot={false} /></div><strong>{report.title}</strong><span className="job-location"><MapPin size={13} />{report.location}</span><div className="job-card-bottom"><span className="mini-avatar">{report.worker ? report.worker.split(' ').map((part) => part[0]).join('').slice(0, 2) : '—'}</span><span>{report.worker || 'Awaiting worker'}</span><span className={report.overdue ? 'due-overdue' : ''}><CalendarClock size={13} />{report.dueAt}</span></div></button>) : <div className="empty-team">No active jobs assigned</div>}</div>;
  })}</div></section>;
}

function WorkerAccountsPage({ workers, reports, onSelect }) {
  const workerRows = workers.map((worker) => {
    const activeReports = reports.filter((report) => {
      if (!openStatus(report.status)) return false;
      if (report.workerId) return report.workerId === worker.id;
      return report.worker === worker.full_name;
    });
    return { worker, activeReports };
  });
  const assignedCount = workerRows.filter(({ activeReports }) => activeReports.length > 0).length;
  const availableCount = workerRows.length - assignedCount;

  return <>
    <div className="worker-summary-grid">
      <div className="worker-summary-card"><span>Worker accounts</span><strong>{workers.length}</strong><small>Profiles with the worker role</small></div>
      <div className="worker-summary-card"><span>With active tasks</span><strong>{assignedCount}</strong><small>Workers with open reports assigned</small></div>
      <div className="worker-summary-card"><span>Unassigned</span><strong>{availableCount}</strong><small>Available for a new assignment</small></div>
    </div>
    {!workers.length ? <section className="panel worker-empty"><EmptyState title="No worker accounts found" text="Worker profiles from Supabase will appear here when their role is set to worker." /></section> :
      <div className="worker-account-grid">{workerRows.map(({ worker, activeReports }) => (
        <section className="panel worker-account-card" key={worker.id}>
          <div className="worker-account-head">
            <div className="worker-avatar"><Users size={18} /></div>
            <div className="worker-identity"><h2>{worker.full_name || 'Unnamed worker'}</h2><span>{worker.role || 'worker'}</span></div>
            <span className={`worker-availability ${activeReports.length ? 'worker-busy' : 'worker-free'}`}>{activeReports.length ? `${activeReports.length} active` : 'Unassigned'}</span>
          </div>
          <div className="worker-profile-id"><span>Account ID</span><code title={worker.id}>{worker.id}</code></div>
          <div className="worker-task-section">
            <div className="worker-task-heading"><strong>Assigned tasks</strong><span>{activeReports.length}</span></div>
            {activeReports.length ? <div className="worker-task-list">{activeReports.map((report) => (
              <button className="worker-task" key={report.id} onClick={() => onSelect(report.id)}>
                <span className="worker-task-copy"><strong>{report.title}</strong><span>{report.id} · {report.location}</span></span>
                <span className="worker-task-meta"><PriorityPill value={report.priority} dot={false} /><StatusPill value={report.status} /><ChevronRight size={15} /></span>
              </button>
            ))}</div> : <div className="worker-no-task"><CheckCircle2 size={16} /><span><strong>No active task assigned</strong><small>This worker is available for assignment.</small></span></div>}
          </div>
        </section>
      ))}</div>
    }
  </>;
}

function AnalyticsPage({ reports, dateRange, setDateRange }) {
  const resolved = reports.filter((report) => ['Resolved', 'Closed'].includes(report.status)).length;
  const active = reports.filter((report) => openStatus(report.status)).length;
  const critical = reports.filter((report) => report.priority === 'Critical').length;
  return <>
    <div className="analytics-toolbar"><span><span className="eyebrow-dot" /> DEMO METRICS FROM THE CURRENT SAMPLE DATA</span><select value={dateRange} onChange={(event) => setDateRange(event.target.value)} aria-label="Choose analytics date range"><option>Last 7 days</option><option>Last 30 days</option><option>This quarter</option></select></div>
    <div className="analytics-summary"><div><span>Reports received</span><strong>{reports.length}</strong><small>in selected period</small></div><div><span>Open reports</span><strong>{active}</strong><small>across all teams</small></div><div><span>Resolved</span><strong>{resolved}</strong><small>awaiting admin review: 0</small></div><div><span>Critical priority</span><strong>{critical}</strong><small>review immediately</small></div></div>
    <div className="analytics-grid"><section className="panel chart-panel"><div className="panel-heading"><div><h2>Reports by day</h2><p>New reports and resolved cases</p></div><div className="chart-legend"><span><i className="legend-blue" />Received</span><span><i className="legend-green" />Resolved</span></div></div><AnalyticsBars /></section><section className="panel category-panel"><div className="panel-heading compact-heading"><div><h2>By issue type</h2><p>Distribution of current sample</p></div><button className="icon-button small-icon-button"><MoreHorizontal size={17} /></button></div>{categoryBars(reports).map((item) => <div className="category-bar-row" key={item.name}><div><span>{item.name}</span><strong>{item.count}</strong></div><div className="progress-track"><i className={`progress-fill fill-${item.color}`} style={{ width: `${item.percent}%` }} /></div></div>)}</section></div>
    <div className="analytics-footnote"><CircleHelp size={16} /><span>Performance and period figures here are examples. Connect Supabase to report live response metrics.</span></div>
  </>;
}

function categoryBars(reports) {
  const counts = new Map();
  reports.forEach((report) => counts.set(report.category, (counts.get(report.category) || 0) + 1));
  const colors = ['blue', 'amber', 'teal', 'violet', 'green'];
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name, count], index) => ({ name, count, color: colors[index % colors.length], percent: Math.max(16, (count / Math.max(1, reports.length)) * 100) }));
}

function ActivityPage({ activity, onSelect }) {
  return <section className="panel activity-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>Changes made by reporters, administrators, and response teams.</p></div><button className="button button-secondary button-small"><ListFilter size={15} /> All activity</button></div><div className="activity-list">{activity.map((item, index) => <button className="activity-row" key={item.id} onClick={() => onSelect(item.reportId)}><div className={`activity-icon activity-${item.type}`}>{item.type === 'assignment' ? <Users size={16} /> : item.type === 'report' ? <Plus size={17} /> : <CheckCircle2 size={16} />}</div><div className="activity-copy"><p><strong>{item.actor}</strong> {item.action}</p><span><b>{item.reportId}</b><i />{item.time}</span></div>{index === 0 && <span className="activity-new">NEW</span>}<ChevronRight size={16} /></button>)}</div><div className="activity-privacy"><ShieldCheck size={15} /><span>Internal notes are visible only to authorized administrators and assigned workers.</span></div></section>;
}

function SettingsPage({ settings, setSettings, teams, onToast }) {
  const update = (index, key, value) => setSettings((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item));
  return <div className="settings-layout"><section className="panel category-settings-panel"><div className="report-page-top"><div><h2>Report categories</h2><p>Set a suggested priority, response team, and target response time for each category.</p></div><button className="button button-primary button-small" onClick={() => onToast('Category rules saved in this demo session.')}><Check size={15} /> Save changes</button></div><div className="settings-table-wrap"><table className="settings-table"><thead><tr><th>Issue category</th><th>Default priority</th><th>Responsible team</th><th>Target response</th></tr></thead><tbody>{settings.map((item, index) => <tr key={item.name}><td><span className="setting-category-icon"><MapPin size={15} /></span><strong>{item.name}</strong></td><td><select value={item.priority} onChange={(event) => update(index, 'priority', event.target.value)} aria-label={`Default priority for ${item.name}`}>{priorityOptions.map((priority) => <option key={priority}>{priority}</option>)}</select></td><td><select value={item.team} onChange={(event) => update(index, 'team', event.target.value)} aria-label={`Responsible team for ${item.name}`}>{teams.map((team) => <option key={team.name}>{team.name}</option>)}</select></td><td><select value={item.target} onChange={(event) => update(index, 'target', event.target.value)} aria-label={`Target response for ${item.name}`}><option>2 hours</option><option>4 hours</option><option>8 hours</option><option>1 business day</option><option>2 business days</option><option>3 business days</option></select></td></tr>)}</tbody></table></div><div className="panel-footer"><span>Defaults are suggestions for administrators; priority and ownership can be reviewed on each report.</span><span>{settings.length} categories</span></div></section>
    <aside className="settings-side"><section className="panel priority-guide"><div className="panel-heading compact-heading"><div><h2>Priority guidance</h2><p>Use the same meaning across every team.</p></div><AlertCircle size={17} className="muted-icon" /></div><div className="priority-guide-list"><div><PriorityPill value="Critical" /><span>Immediate threat to life or severe injury risk.</span></div><div><PriorityPill value="High" /><span>Significant hazard likely to cause an accident or injury.</span></div><div><PriorityPill value="Normal" /><span>Needs repair, with lower immediate risk.</span></div><div><PriorityPill value="Low" /><span>Minor issue or routine maintenance.</span></div></div></section><section className="assignment-rule-card"><div className="rule-card-icon"><ShieldCheck size={18} /></div><div><strong>Manual assignment is on</strong><p>Reports stay in the queue until an administrator assigns a team or worker. Automatic assignment is not enabled in this demo.</p></div><span className="rule-pill">SAFE DEFAULT</span></section></aside></div>;
}

function ReportDrawer({ report, teams, workers, reports, connected, onClose, onSave, onToast, onReason }) {
  const [team, setTeam] = useState(report.team || '');
  const [worker, setWorker] = useState(report.worker || '');
  const [dueAt, setDueAt] = useState(report.dueAt || '');
  const [note, setNote] = useState('');
  const [pendingAction, setPendingAction] = useState('');
  const workerOptions = workers.map((item) => typeof item === 'string' ? item : item.full_name).filter(Boolean);
  const saveWithFeedback = async (action, patch, event) => {
    if (pendingAction) return null;
    setPendingAction(action);
    try {
      return await onSave(report.id, patch, event);
    } finally {
      setPendingAction('');
    }
  };
  const handleAssign = async () => {
    if (!team || (connected && !worker)) return;
    const nextStatus = ['Submitted', 'Under review', 'Needs information', 'Reopened'].includes(report.status) ? 'Assigned' : report.status;
    const updated = await saveWithFeedback('assignment', { team, worker, dueAt, status: nextStatus, overdue: false }, `Assigned to ${worker || team}, ${team}. Due ${dueAt || 'date not set'}.`);
    if (!updated) return;
    onToast(`${report.id} assigned to ${team}.`);
  };
  const saveNote = async (event) => {
    event.preventDefault();
    if (!note.trim()) return;
    const nextNotes = [...(report.internalNotes || []), { author: 'Ahmed Memon', text: note.trim(), time: 'Just now' }];
    const updated = await saveWithFeedback('note', { internalNotes: nextNotes });
    if (!updated) return;
    setNote('');
    onToast('Internal note added. It is not visible to the reporter.');
  };
  const changePriority = async (value) => {
    const updated = await saveWithFeedback('priority', { priority: value }, `Priority set to ${value}.`);
    if (!updated) return;
    onToast(`Priority updated to ${value}.`);
  };
  const changeStatus = async (value) => {
    if (value === 'Needs information') { onReason('Request information'); return; }
    if (['Closed', 'Duplicate', 'Rejected'].includes(value)) { onReason(value); return; }
    const updated = await saveWithFeedback('status', { status: value, overdue: false }, `Status changed to ${value}.`);
    if (!updated) return;
    onToast(`${report.id} status updated to ${value}.`);
  };
  return <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <aside className="report-drawer" aria-label={`Report details for ${report.id}`}>
      <div className="drawer-topbar"><div className="drawer-report-ref"><button className="icon-button" aria-label="Close report details" onClick={onClose}><X size={18} /></button><span>{report.id}</span><i className="ref-live-dot" /></div><div className="drawer-top-actions"><button className="icon-button" aria-label="More report actions"><MoreHorizontal size={18} /></button><button className="icon-button" aria-label="Close details" onClick={onClose}><X size={18} /></button></div></div>
      <div className="drawer-scroll">
        <div className="drawer-title-area"><div className="drawer-title-badges"><PriorityPill value={report.priority} /><StatusPill value={report.status} /></div><h2>{report.title}</h2><div className="drawer-location"><MapPin size={15} /><span>{report.location}</span><button aria-label="Copy location"><ArrowUpRight size={14} /></button></div></div>
        <PhotoIllustration report={report} />
        <div className="detail-info-grid"><div><span>Issue type</span><strong>{report.category}</strong></div><div><span>Reported</span><strong>{report.reportedAt}</strong></div><div><span>Area</span><strong>{report.area}</strong></div><div><span>Reporter</span><strong>{report.reporter}</strong></div></div>
        <section className="drawer-section"><div className="drawer-section-heading"><h3>Report details</h3><span className="detail-privacy"><ShieldCheck size={13} /> Staff only</span></div><p className="report-description">{report.description}</p><div className="reporter-contact"><span>Follow-up contact</span><strong>{report.reporterContact}</strong></div></section>
        {report.worker && ['Resolved', 'Closed'].includes(report.status) && <section className="drawer-section evidence-section"><div className="drawer-section-heading"><div><h3>Worker completion evidence</h3><p>Submitted for admin review.</p></div>{report.evidencePhotos?.length > 0 && <span className="internal-tag">{report.evidencePhotos.length} PHOTO{report.evidencePhotos.length === 1 ? '' : 'S'}</span>}</div>{report.evidencePhotos?.length ? <div className="evidence-photo-grid">{report.evidencePhotos.map((photo) => photo.url ? <a href={photo.url} target="_blank" rel="noreferrer" key={photo.id}><img src={photo.url} alt={photo.original_filename || 'Worker completion proof'} /><span>{photo.original_filename || 'Completion photo'} · {photo.uploaderName}</span></a> : <div className="evidence-photo-unavailable" key={photo.id}>Photo access is not available for this account.</div>)}</div> : <p className="report-description">No worker proof photo is linked to this report yet.</p>}<p className="report-description">{report.completionNote || 'The worker marked this issue as fixed.'}</p></section>}
        <section className="drawer-section assignment-section"><div className="drawer-section-heading"><div><h3>Priority & assignment</h3><p>Route the work to the team responsible.</p></div><Settings2 size={17} className="muted-icon" /></div>
          <label className="field-label">Priority {pendingAction === 'priority' && <span className="field-saving"><ButtonSpinner /> Saving priority…</span>}<select disabled={Boolean(pendingAction)} value={report.priority} onChange={(event) => changePriority(event.target.value)}>{priorityOptions.map((priority) => <option key={priority}>{priority}</option>)}</select></label>
          <label className="field-label">Department / team <select value={team} onChange={(event) => { setTeam(event.target.value); if (!event.target.value) setWorker(''); }}><option value="">Choose a team</option>{teams.map((item) => <option key={item.name}>{item.name}</option>)}</select></label>
          <label className="field-label">Assign worker <select value={worker} onChange={(event) => setWorker(event.target.value)}><option value="">{workerOptions.length ? 'Select a worker' : 'No worker profiles found'}</option>{workerOptions.map((name) => <option key={name}>{name}</option>)}</select></label>
          {connected && <small className="field-hint">Add workers in Supabase profiles with role “worker”. Team names are currently local labels; assignments save to the selected worker.</small>}
          <label className="field-label">Target response by <input type="text" value={dueAt} onChange={(event) => setDueAt(event.target.value)} placeholder="e.g. Dec 10, 2026" /></label>
          <button className="button button-primary assign-button" onClick={handleAssign} aria-busy={pendingAction === 'assignment'} disabled={Boolean(pendingAction) || !team || (connected && (!worker || !workerOptions.length))}>{pendingAction === 'assignment' ? <><ButtonSpinner /> Saving assignment…</> : <><Users size={16} /> Save assignment</>}</button>
        </section>
        <section className="drawer-section status-section"><div className="drawer-section-heading"><div><h3>Update status</h3><p>Changes appear in the reporter’s timeline.</p></div></div><label className="field-label">Report status {pendingAction === 'status' && <span className="field-saving"><ButtonSpinner /> Saving status…</span>}<select disabled={Boolean(pendingAction)} value={report.status} onChange={(event) => changeStatus(event.target.value)}>{statusOptions.map((status) => <option key={status}>{status}</option>)}</select></label></section>
        <section className="drawer-section internal-notes-section"><div className="drawer-section-heading"><div><h3>Internal notes</h3><p>Only administrators and assigned workers can see these notes.</p></div><span className="internal-tag"><ShieldCheck size={12} /> PRIVATE</span></div>
          <form className="note-composer" onSubmit={saveNote}><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add a note for your team..." aria-label="Add an internal note" /><div><span>Visible to staff only</span><button className="button button-secondary button-small" type="submit" aria-busy={pendingAction === 'note'} disabled={Boolean(pendingAction) || !note.trim()}>{pendingAction === 'note' ? <><ButtonSpinner /> Adding note…</> : <><MessageSquareText size={14} /> Add note</>}</button></div></form>
          {(report.internalNotes || []).length > 0 && <div className="notes-list">{[...report.internalNotes].reverse().map((item, index) => <div className="note-item" key={`${item.time}-${index}`}><div className="mini-avatar">{item.author.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div><div><div className="note-meta"><strong>{item.author}</strong><span>{item.time}</span></div><p>{item.text}</p></div></div>)}</div>}
        </section>
        <section className="drawer-section timeline-section"><div className="drawer-section-heading"><div><h3>Status history</h3><p>Recorded changes to this report.</p></div></div><div className="timeline-list">{[...report.timeline].reverse().map((item, index) => <div className={`timeline-item ${index === 0 ? 'timeline-current' : ''}`} key={`${item.time}-${index}`}><div className="timeline-rail"><span>{index === 0 ? <Check size={11} /> : null}</span>{index < report.timeline.length - 1 && <i />}</div><div className="timeline-copy"><div><strong>{item.status}</strong><time>{item.time}</time></div><p>{item.detail}</p><small>by {item.actor}</small></div></div>)}</div></section>
        <section className="drawer-section report-actions-section"><div className="drawer-section-heading"><div><h3>Other actions</h3><p>Record a reason for every outcome change.</p></div></div><div className="other-actions-grid"><button onClick={() => onReason('Request information')}><MessageSquareText size={15} /> Request details</button><button onClick={() => onReason('Duplicate')}><CopyIcon /> Mark duplicate</button><button onClick={() => onReason('Rejected')} className="danger-action"><X size={15} /> Reject report</button><button onClick={() => onReason('Closed')}><CheckCircle2 size={15} /> Close report</button></div></section>
      <div className="drawer-endnote"><ShieldCheck size={15} /> {connected ? 'Changes save to the connected SafeRoute project.' : 'Changes update the sample report in this page session.'}</div>
      </div>
    </aside>
  </div>;
}

function CopyIcon() { return <FileText size={15} />; }

function PhotoIllustration({ report, compact = false }) {
  const category = report.category.toLowerCase();
  const isWater = category.includes('flood') || category.includes('drain');
  const isSignal = category.includes('traffic') || category.includes('sign');
  const isSidewalk = category.includes('sidewalk');
  const photo = compact && report.evidencePhotos?.length
    ? report.evidencePhotos.at(-1)
    : report.photos?.find((item) => item.uploaderRole !== 'worker') || report.photos?.[0];
  return <div className={`photo-illustration ${compact ? 'photo-compact' : ''}`} role="img" aria-label={`${photo?.original_filename || report.photoLabel || 'Report'} photo`}>
    {photo?.url ? <img className="photo-real-image" src={photo.url} alt={photo.original_filename || report.title} /> : <>
    <svg viewBox="0 0 520 220" preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id={`sky-${report.id}`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#c7d9e5" /><stop offset="1" stopColor="#e8e4d9" /></linearGradient><linearGradient id={`street-${report.id}`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#66717a" /><stop offset="1" stopColor="#39434d" /></linearGradient></defs>
      <rect width="520" height="220" fill={`url(#sky-${report.id})`} /><circle cx="418" cy="41" r="25" fill="#f5d99a" opacity=".68" />
      <path d="M0 116 52 73l37 29 48-48 59 58 36-31 52 35H0Z" fill="#aebcbd" opacity=".55" />
      <rect x="0" y="108" width="520" height="46" fill="#c8c5b8" />
      <g fill="#8d9b9b"><rect x="25" y="77" width="47" height="77" /><rect x="82" y="95" width="64" height="59" /><rect x="378" y="82" width="51" height="72" /><rect x="439" y="99" width="54" height="55" /></g>
      <g fill="#e8e4d9" opacity=".8"><rect x="34" y="88" width="8" height="11" /><rect x="54" y="88" width="8" height="11" /><rect x="94" y="106" width="9" height="10" /><rect x="116" y="106" width="9" height="10" /><rect x="390" y="93" width="8" height="10" /><rect x="410" y="93" width="8" height="10" /></g>
      <path d="M0 147h520v73H0z" fill={`url(#street-${report.id})`} />
      <path d="M0 154h520v5H0z" fill="#d1c7ad" opacity=".9" />
      {isWater ? <><path d="M44 185c56-29 116 16 177-2s121-21 246 2v35H44z" fill="#78aeba" opacity=".76" /><path d="M101 193c46-12 85 10 123 2m45-8c31-9 72-4 101 6" stroke="#d4f0ee" strokeWidth="3" fill="none" opacity=".8" /></> : isSignal ? <><path d="M258 148V37" stroke="#53616b" strokeWidth="8" /><rect x="235" y="39" width="45" height="68" rx="7" fill="#36414b" /><circle cx="257" cy="54" r="8" fill="#b94b45" /><circle cx="257" cy="73" r="8" fill="#e3ad45" /><circle cx="257" cy="92" r="8" fill="#5d966f" /><path d="M280 55h61" stroke="#53616b" strokeWidth="6" /><rect x="336" y="49" width="44" height="12" rx="4" fill="#36414b" /></> : isSidewalk ? <><path d="M0 138h520v22H0z" fill="#b9b4a4" /><path d="m90 138 18 22m61-22 2 22m82-22-13 22m85-22 22 22m80-22-9 22" stroke="#8d928f" strokeWidth="2" /><path d="M165 140h68v20h-68z" fill="#9d9a90" /></> : <><path d="M92 204c38-16 75-14 108-1 21 8 33 10 59 5 19-4 32-1 51 9v3H80z" fill="#252e34" /><path d="M107 207c44-12 88-8 121 0" stroke="#505a61" strokeWidth="3" fill="none" /><path d="M19 191h52m64 0h42m111 0h41m51 0h58" stroke="#e4d6a3" strokeWidth="4" strokeDasharray="22 14" opacity=".88" /></>}
      <rect width="520" height="220" fill="#1d2d3b" opacity=".09" />
    </svg>
    </>}
    {!compact && <><div className="photo-tag"><MapPin size={13} />{photo?.url ? photo.original_filename || 'Report photo' : report.isLive ? 'Photo unavailable' : 'Sample photo preview'} <span>{photo?.url ? 'UPLOADED' : report.isLive ? 'NO ACCESS' : 'DEMO'}</span></div>{photo?.url && <a className="photo-expand" href={photo.url} target="_blank" rel="noreferrer" aria-label="View larger photo"><ArrowUpRight size={15} /></a>}</>}
  </div>;
}

function ReasonDialog({ dialog, saving, onChange, onClose, onConfirm }) {
  const prompt = dialog.type === 'Request information' ? 'What additional details should the reporter provide?' : dialog.type === 'Duplicate' ? 'Which existing report is this a duplicate of? Include the report ID and reason.' : dialog.type === 'Rejected' ? 'Why is this report being rejected? The reason will be recorded.' : 'Add a short reason for closing this report.';
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}><section className="reason-modal" role="dialog" aria-modal="true" aria-labelledby="reason-title"><div className="modal-head"><span className="modal-icon"><MessageSquareText size={18} /></span><button className="icon-button" aria-label="Close dialog" onClick={onClose} disabled={saving}><X size={18} /></button></div><h2 id="reason-title">{dialog.type}</h2><p>{dialog.type === 'Request information' ? 'The reporter will see your message and can reply to this report.' : 'This reason will be included in the report’s status history.'}</p><label className="field-label reason-label">{prompt}<textarea value={dialog.text} onChange={(event) => onChange(event.target.value)} rows="4" placeholder="Write a clear, specific reason..." autoFocus disabled={saving} /></label><div className="modal-actions"><button className="button button-secondary" onClick={onClose} disabled={saving}>Cancel</button><button className="button button-primary" onClick={onConfirm} aria-busy={saving} disabled={saving || !dialog.text.trim()}>{saving ? <><ButtonSpinner /> Updating…</> : <>Confirm update <ArrowRight size={15} /></>}</button></div></section></div>;
}

function ButtonSpinner() { return <span className="button-spinner" aria-hidden="true" />; }

function ResponseChart() {
  return <svg className="response-chart" viewBox="0 0 520 95" preserveAspectRatio="none" aria-label="First review time trend over seven days" role="img"><defs><linearGradient id="responseFill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#145da0" stopOpacity=".18" /><stop offset="1" stopColor="#145da0" stopOpacity="0" /></linearGradient></defs><path d="M0 48 C30 43 45 22 78 27 S124 62 153 56 S204 32 230 41 S276 55 304 40 S349 36 378 49 S427 59 454 34 S490 23 520 18 L520 95 L0 95Z" fill="url(#responseFill)" /><path d="M0 48 C30 43 45 22 78 27 S124 62 153 56 S204 32 230 41 S276 55 304 40 S349 36 378 49 S427 59 454 34 S490 23 520 18" fill="none" stroke="#145da0" strokeWidth="3" strokeLinecap="round" /><circle cx="520" cy="18" r="4" fill="#fff" stroke="#145da0" strokeWidth="3" /></svg>;
}

function AnalyticsBars() {
  const rows = [
    { day: 'Mon', received: 42, resolved: 27 }, { day: 'Tue', received: 58, resolved: 35 },
    { day: 'Wed', received: 46, resolved: 31 }, { day: 'Thu', received: 72, resolved: 50 },
    { day: 'Fri', received: 65, resolved: 42 }, { day: 'Sat', received: 39, resolved: 25 },
    { day: 'Sun', received: 51, resolved: 34 },
  ];
  return <div className="bar-chart" role="img" aria-label="Example reports received and resolved by day">{rows.map((row) => <div className="bar-column" key={row.day}><div className="bar-pair"><i className="bar-received" style={{ height: `${row.received}%` }} /><i className="bar-resolved" style={{ height: `${row.resolved}%` }} /></div><span>{row.day}</span></div>)}</div>;
}

function EmptyState({ title, text }) { return <div className="empty-state"><span><FileText size={19} /></span><strong>{title}</strong><p>{text}</p></div>; }

export default App;
