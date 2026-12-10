const history = (status, actor, detail, time) => ({ status, actor, detail, time });

export const seedReports = [
  {
    id: 'RPT-1048', title: 'Deep pothole at the bus lane', category: 'Pothole',
    description: 'A deep pothole has opened in the left lane. Buses and motorcycles are swerving around it, especially during the evening rush.',
    location: 'Main Boulevard, near Model Town Gate 2', area: 'Model Town', priority: 'Critical', status: 'Submitted',
    reporter: 'Mariam Ali', reporterContact: 'mariam.a@example.com', reportedAt: 'Today, 9:42 AM', dueAt: 'Today, 1:00 PM',
    team: 'Roads & Potholes', worker: '', latitude: 31.4936, longitude: 74.3261, photoLabel: 'Pothole in the bus lane',
    timeline: [history('Submitted', 'Mariam Ali', 'Report received from the reporter portal.', 'Today, 9:42 AM')],
    internalNotes: [],
  },
  {
    id: 'RPT-1047', title: 'Traffic signal not cycling', category: 'Traffic signal',
    description: 'The signal has been stuck on green for the cross street for several minutes. A traffic warden is not currently present.',
    location: 'Kalma Chowk, Ferozepur Road', area: 'Gulberg', priority: 'High', status: 'Under review',
    reporter: 'Usman Raza', reporterContact: '0300 555 0142', reportedAt: 'Today, 8:58 AM', dueAt: 'Today, 3:00 PM',
    team: 'Traffic Engineering', worker: '', latitude: 31.5038, longitude: 74.3308, photoLabel: 'Traffic signal at Kalma Chowk',
    timeline: [history('Submitted', 'Usman Raza', 'Report received from the reporter portal.', 'Today, 8:58 AM'), history('Under review', 'Ahmed Memon', 'Checking the junction and confirming signal fault.', 'Today, 9:11 AM')],
    internalNotes: [],
  },
  {
    id: 'RPT-1046', title: 'Exposed utility cover', category: 'Utility cover',
    description: 'A broken cover is exposing a utility chamber on the sidewalk. The opening is partly hidden by a tree shadow.',
    location: 'Canal Road, opposite Jinnah Hospital', area: 'Samanabad', priority: 'High', status: 'Assigned',
    reporter: 'Nida Shah', reporterContact: 'nida.shah@example.com', reportedAt: 'Today, 8:20 AM', dueAt: 'Today, 4:30 PM',
    team: 'Utilities & Power', worker: 'Bilal Khan', latitude: 31.5355, longitude: 74.3238, photoLabel: 'Broken utility cover on sidewalk',
    timeline: [history('Submitted', 'Nida Shah', 'Report received from the reporter portal.', 'Today, 8:20 AM'), history('Assigned', 'Ahmed Memon', 'Assigned to Bilal Khan, Utilities & Power.', 'Today, 8:49 AM')],
    internalNotes: [{ author: 'Ahmed Memon', text: 'Please cone off the opening before replacing the cover.', time: 'Today, 8:52 AM' }],
  },
  {
    id: 'RPT-1045', title: 'Uneven sidewalk outside school', category: 'Sidewalk',
    description: 'Several paving slabs have lifted along the school entrance. The raised edge is difficult to see after sunset.',
    location: 'College Road, near Govt. Girls High School', area: 'Iqbal Town', priority: 'Normal', status: 'In progress',
    reporter: 'Hina Javed', reporterContact: '0312 621 9800', reportedAt: 'Yesterday, 4:36 PM', dueAt: 'Dec 10, 2026',
    team: 'Public Works', worker: 'Ayesha Malik', latitude: 31.5048, longitude: 74.2826, photoLabel: 'Raised sidewalk slabs near school',
    timeline: [history('Submitted', 'Hina Javed', 'Report received from the reporter portal.', 'Yesterday, 4:36 PM'), history('Assigned', 'Ahmed Memon', 'Assigned to Ayesha Malik, Public Works.', 'Yesterday, 5:02 PM'), history('In progress', 'Ayesha Malik', 'Crew has started levelling the paving slabs.', 'Today, 8:15 AM')],
    internalNotes: [],
  },
  {
    id: 'RPT-1044', title: 'Water pooling across the service road', category: 'Flooding / drainage',
    description: 'Water is covering most of the service road after overnight rain. Please check the nearby drain before the next storm.',
    location: 'Johar Town, Block H-3 service lane', area: 'Johar Town', priority: 'High', status: 'In progress',
    reporter: 'Sana Tariq', reporterContact: 'sana.t@example.com', reportedAt: 'Yesterday, 1:04 PM', dueAt: 'Dec 7, 2026',
    team: 'Drainage & Flooding', worker: 'Faraz Hussain', latitude: 31.4699, longitude: 74.2717, photoLabel: 'Standing water on service road', overdue: true,
    timeline: [history('Submitted', 'Sana Tariq', 'Report received from the reporter portal.', 'Yesterday, 1:04 PM'), history('Assigned', 'Ahmed Memon', 'Assigned to Faraz Hussain, Drainage & Flooding.', 'Yesterday, 1:36 PM'), history('In progress', 'Faraz Hussain', 'Crew is clearing the blocked drain.', 'Today, 7:50 AM')],
    internalNotes: [],
  },
  {
    id: 'RPT-1043', title: 'Missing street sign at intersection', category: 'Traffic sign',
    description: 'The stop sign is missing from the north approach. The post is still there but the sign plate has gone.',
    location: 'Wahdat Road at Multan Road', area: 'Samanabad', priority: 'Normal', status: 'Needs information',
    reporter: 'Ali Hamza', reporterContact: 'ali.hamza@example.com', reportedAt: 'Yesterday, 11:18 AM', dueAt: 'Dec 11, 2026',
    team: 'Traffic Engineering', worker: '', latitude: 31.5397, longitude: 74.2962, photoLabel: 'Empty street sign post',
    timeline: [history('Submitted', 'Ali Hamza', 'Report received from the reporter portal.', 'Yesterday, 11:18 AM'), history('Needs information', 'Ahmed Memon', 'Asked the reporter to confirm which approach is affected.', 'Yesterday, 11:43 AM')],
    internalNotes: [],
  },
  {
    id: 'RPT-1042', title: 'Loose debris near the roundabout', category: 'Road debris',
    description: 'Construction debris has spilled into the outer lane. Most cars are able to pass, but the lane is narrower than usual.',
    location: 'Liberty Roundabout, outer lane', area: 'Gulberg', priority: 'Low', status: 'Resolved',
    reporter: 'Zara Noor', reporterContact: '0301 440 7721', reportedAt: 'Dec 5, 2026, 2:12 PM', dueAt: 'Dec 8, 2026',
    team: 'Roads & Potholes', worker: 'Usman Tariq', latitude: 31.5115, longitude: 74.3422, photoLabel: 'Road debris by the roundabout', completionNote: 'Debris removed and lane swept. Temporary cones collected after the area was clear.',
    timeline: [history('Submitted', 'Zara Noor', 'Report received from the reporter portal.', 'Dec 5, 2026, 2:12 PM'), history('Assigned', 'Ahmed Memon', 'Assigned to Usman Tariq, Roads & Potholes.', 'Dec 5, 2026, 3:04 PM'), history('Resolved', 'Usman Tariq', 'Debris removed and lane swept. Completion photo added.', 'Dec 6, 2026, 10:28 AM')],
    internalNotes: [],
  },
  {
    id: 'RPT-1041', title: 'Drain grate is missing', category: 'Flooding / drainage',
    description: 'The grate is missing from the curb drain. A temporary barrier has been placed by nearby shopkeepers.',
    location: 'Raiwind Road, near Thokar Niaz Baig', area: 'Thokar Niaz Baig', priority: 'Critical', status: 'Submitted',
    reporter: 'Hamza Iqbal', reporterContact: 'hamza.iqbal@example.com', reportedAt: 'Yesterday, 10:08 AM', dueAt: 'Dec 7, 2026',
    team: 'Drainage & Flooding', worker: '', latitude: 31.4422, longitude: 74.2587, photoLabel: 'Missing drain grate at curb', overdue: true,
    timeline: [history('Submitted', 'Hamza Iqbal', 'Report received from the reporter portal.', 'Yesterday, 10:08 AM')],
    internalNotes: [],
  },
];

export const seedTeams = [
  { name: 'Roads & Potholes', lead: 'Naveed Akhtar', active: 8, available: 3, color: 'blue', categories: 'Potholes, road surface, debris' },
  { name: 'Traffic Engineering', lead: 'Sadia Iqbal', active: 5, available: 2, color: 'violet', categories: 'Signals, traffic signs, road markings' },
  { name: 'Utilities & Power', lead: 'Bilal Khan', active: 4, available: 1, color: 'amber', categories: 'Utility covers, exposed wiring' },
  { name: 'Drainage & Flooding', lead: 'Faraz Hussain', active: 6, available: 2, color: 'teal', categories: 'Flooding, drains, culverts' },
  { name: 'Public Works', lead: 'Ayesha Malik', active: 7, available: 4, color: 'green', categories: 'Sidewalks, curbs, public structures' },
];

export const seedCategorySettings = [
  { name: 'Pothole or damaged road surface', priority: 'High', team: 'Roads & Potholes', target: '4 hours' },
  { name: 'Broken or missing traffic sign', priority: 'Normal', team: 'Traffic Engineering', target: '1 business day' },
  { name: 'Non-working traffic light', priority: 'Critical', team: 'Traffic Engineering', target: '2 hours' },
  { name: 'Damaged sidewalk or curb', priority: 'Normal', team: 'Public Works', target: '3 business days' },
  { name: 'Exposed wire or utility cover', priority: 'High', team: 'Utilities & Power', target: '4 hours' },
  { name: 'Road debris or obstruction', priority: 'Normal', team: 'Roads & Potholes', target: '8 hours' },
  { name: 'Flooding or drainage problem', priority: 'High', team: 'Drainage & Flooding', target: '4 hours' },
  { name: 'Damaged bridge or public structure', priority: 'High', team: 'Public Works', target: '1 business day' },
  { name: 'Dangerous construction area', priority: 'Critical', team: 'Traffic Engineering', target: '2 hours' },
  { name: 'Other hazard', priority: 'Normal', team: 'Public Works', target: '2 business days' },
];

export const seedActivity = [
  { id: 'ACT-01', type: 'assignment', reportId: 'RPT-1046', actor: 'Ahmed Memon', action: 'assigned the report to Bilal Khan', time: 'Today, 8:49 AM' },
  { id: 'ACT-02', type: 'status', reportId: 'RPT-1045', actor: 'Ayesha Malik', action: 'started work on the sidewalk repair', time: 'Today, 8:15 AM' },
  { id: 'ACT-03', type: 'report', reportId: 'RPT-1048', actor: 'Mariam Ali', action: 'submitted a critical pothole report', time: 'Today, 9:42 AM' },
  { id: 'ACT-04', type: 'status', reportId: 'RPT-1044', actor: 'Faraz Hussain', action: 'updated the drainage job to in progress', time: 'Today, 7:50 AM' },
];
