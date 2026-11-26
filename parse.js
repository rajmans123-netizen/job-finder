// Job Finder: reads a resume's text on the phone (the roles, skills, years worked and city) and builds ready job-site searches.
// Pure functions with no DOM, so `node test/parse.test.mjs` can check them. Nothing here talks to the network.

// ---------- roles: one searchable title, its true synonyms, and related titles worth searching too
const T = (title, syn = [], also = []) => ({ title, syn: [title.toLowerCase(), ...syn], also });
export const TITLES = [
  // software and IT
  T('Software Engineer', ['software developer', 'software development engineer', 'sde', 'programmer', 'application developer', 'associate software engineer', 'senior software engineer', 'software engineer trainee', 'graduate engineer trainee it'], ['Backend Developer', 'Full Stack Developer']),
  T('Frontend Developer', ['front end developer', 'front end engineer', 'frontend engineer', 'ui developer'], ['React Developer', 'Full Stack Developer', 'Web Developer']),
  T('React Developer', ['react js developer', 'reactjs developer', 'react.js developer'], ['Frontend Developer', 'Full Stack Developer']),
  T('Angular Developer', ['angular js developer', 'angularjs developer'], ['Frontend Developer', 'Full Stack Developer']),
  T('Backend Developer', ['back end developer', 'backend engineer', 'back end engineer'], ['Software Engineer', 'Full Stack Developer']),
  T('Java Developer', ['java software developer', 'java backend developer', 'java full stack developer'], ['Backend Developer', 'Software Engineer']),
  T('Python Developer', ['django developer', 'python backend developer'], ['Backend Developer', 'Software Engineer']),
  T('Node.js Developer', ['node js developer', 'nodejs developer', 'node developer'], ['Backend Developer', 'Full Stack Developer']),
  T('.NET Developer', ['dot net developer', 'dotnet developer', 'asp.net developer', 'c# developer'], ['Backend Developer', 'Software Engineer']),
  T('PHP Developer', ['laravel developer'], ['Web Developer', 'Backend Developer']),
  T('Full Stack Developer', ['full stack engineer', 'fullstack developer', 'fullstack engineer', 'mern stack developer', 'mean stack developer', 'mern developer'], ['Software Engineer', 'Web Developer']),
  T('Web Developer', ['wordpress developer', 'website developer', 'shopify developer'], ['Frontend Developer', 'Full Stack Developer']),
  T('Android Developer', ['android app developer', 'android engineer'], ['Mobile App Developer', 'Flutter Developer']),
  T('iOS Developer', ['ios app developer', 'ios engineer', 'swift developer'], ['Mobile App Developer']),
  T('Flutter Developer', ['flutter app developer'], ['Mobile App Developer', 'Android Developer']),
  T('Mobile App Developer', ['mobile developer', 'app developer', 'react native developer', 'mobile application developer'], ['Android Developer', 'Flutter Developer']),
  T('Game Developer', ['unity developer', 'unity 3d developer', 'game programmer'], ['Unity Developer', 'Software Engineer']),
  T('Data Analyst', ['data analytics associate', 'junior data analyst', 'senior data analyst', 'data analyst intern'], ['Business Analyst', 'MIS Executive', 'Power BI Developer']),
  T('MIS Executive', ['mis analyst', 'mis coordinator', 'mis manager', 'reporting analyst', 'reporting executive'], ['Data Analyst', 'Business Analyst']),
  T('Power BI Developer', ['bi developer', 'business intelligence developer', 'business intelligence analyst', 'bi analyst', 'tableau developer'], ['Data Analyst', 'Business Analyst']),
  T('Data Scientist', ['junior data scientist', 'associate data scientist'], ['Machine Learning Engineer', 'Data Analyst']),
  T('Data Engineer', ['big data engineer', 'etl developer', 'data pipeline engineer'], ['ETL Developer', 'Software Engineer']),
  T('Machine Learning Engineer', ['ml engineer', 'ai engineer', 'ai ml engineer', 'deep learning engineer', 'nlp engineer', 'generative ai engineer', 'genai engineer', 'computer vision engineer'], ['Data Scientist', 'AI Engineer']),
  T('Business Analyst', ['functional analyst', 'business systems analyst', 'it business analyst'], ['Data Analyst', 'Product Analyst']),
  T('Product Analyst', [], ['Business Analyst', 'Data Analyst']),
  T('Product Manager', ['associate product manager', 'product owner', 'apm'], ['Product Owner', 'Business Analyst']),
  T('Project Manager', ['project coordinator', 'program manager', 'delivery manager', 'project lead'], ['Project Coordinator', 'Scrum Master']),
  T('Scrum Master', ['agile coach'], ['Project Manager']),
  T('QA Engineer', ['quality assurance engineer', 'software tester', 'qa analyst', 'test analyst', 'manual tester', 'software test engineer', 'qa tester'], ['Automation Test Engineer', 'Software Tester']),
  T('Automation Test Engineer', ['automation tester', 'sdet', 'test automation engineer', 'selenium tester', 'automation engineer qa'], ['QA Engineer', 'SDET']),
  T('DevOps Engineer', ['devops', 'site reliability engineer', 'sre', 'platform engineer', 'build and release engineer'], ['Cloud Engineer', 'Site Reliability Engineer']),
  T('Cloud Engineer', ['aws engineer', 'azure engineer', 'aws cloud engineer', 'cloud support engineer', 'cloud administrator'], ['DevOps Engineer', 'AWS Engineer']),
  T('Solution Architect', ['solutions architect', 'cloud architect', 'software architect', 'technical architect', 'enterprise architect'], ['Technical Lead', 'Cloud Architect']),
  T('Network Engineer', ['network administrator', 'noc engineer', 'network support engineer', 'network security engineer'], ['System Administrator']),
  T('System Administrator', ['sysadmin', 'systems administrator', 'it administrator', 'linux administrator', 'windows administrator', 'system admin'], ['IT Support Engineer', 'Network Engineer']),
  T('IT Support Engineer', ['it support', 'technical support engineer', 'desktop support engineer', 'desktop support', 'helpdesk engineer', 'help desk', 'service desk analyst', 'it executive', 'it support executive', 'technical support executive'], ['Desktop Support Engineer', 'System Administrator']),
  T('Cyber Security Analyst', ['cybersecurity analyst', 'security analyst', 'soc analyst', 'information security analyst', 'penetration tester', 'vapt analyst', 'ethical hacker'], ['SOC Analyst', 'Information Security Analyst']),
  T('Salesforce Developer', ['salesforce administrator', 'salesforce admin', 'salesforce consultant'], ['Salesforce Administrator']),
  T('SAP Consultant', ['sap fico consultant', 'sap mm consultant', 'sap sd consultant', 'sap abap developer', 'abap developer', 'sap basis consultant', 'sap functional consultant'], ['SAP FICO Consultant', 'SAP MM Consultant']),
  // design and content
  T('UI/UX Designer', ['ui ux designer', 'ux designer', 'ui designer', 'product designer', 'user experience designer', 'interaction designer', 'ux ui designer'], ['Product Designer', 'UX Researcher']),
  T('Graphic Designer', ['visual designer', 'creative designer', 'dtp operator', 'graphics designer'], ['Visual Designer', 'Motion Graphics Designer']),
  T('Video Editor', ['motion graphics designer', 'motion designer', 'video producer', 'post production'], ['Motion Graphics Designer', 'Content Creator']),
  T('Content Writer', ['copywriter', 'copy writer', 'content creator', 'content strategist', 'blog writer', 'content editor'], ['Copywriter', 'Content Strategist']),
  T('Technical Writer', ['documentation specialist', 'technical content writer'], ['Content Writer']),
  T('Photographer', ['videographer', 'cinematographer', 'photo editor'], ['Videographer', 'Video Editor']),
  T('Interior Designer', ['3d visualizer', '3d visualiser', 'interior design executive'], ['3D Visualiser', 'Architect']),
  T('Fashion Designer', ['apparel designer', 'textile designer', 'fashion stylist'], ['Merchandiser', 'Textile Designer']),
  T('Merchandiser', ['visual merchandiser', 'fashion merchandiser', 'merchandising executive'], ['Fashion Designer', 'Buyer']),
  // marketing and sales
  T('Digital Marketing Executive', ['digital marketer', 'digital marketing specialist', 'digital marketing manager', 'digital marketing associate', 'digital marketing analyst'], ['SEO Executive', 'Social Media Manager', 'Performance Marketing Executive']),
  T('SEO Executive', ['seo analyst', 'seo specialist', 'seo manager', 'seo associate'], ['Digital Marketing Executive', 'Content Writer']),
  T('Social Media Manager', ['social media executive', 'social media marketing executive', 'social media specialist', 'community manager'], ['Digital Marketing Executive', 'Content Creator']),
  T('Performance Marketing Executive', ['performance marketer', 'performance marketing manager', 'sem specialist', 'paid media specialist', 'google ads specialist', 'ppc executive'], ['Digital Marketing Executive']),
  T('Marketing Executive', ['marketing manager', 'marketing coordinator', 'marketing associate', 'brand manager', 'brand executive', 'marketing officer'], ['Digital Marketing Executive', 'Brand Executive']),
  T('Sales Executive', ['sales officer', 'sales associate', 'sales representative', 'sales manager', 'field sales executive', 'sales coordinator', 'area sales manager', 'territory sales manager', 'sales engineer'], ['Business Development Executive', 'Inside Sales Executive']),
  T('Inside Sales Executive', ['inside sales', 'inside sales associate', 'telesales executive', 'tele sales executive'], ['Sales Executive', 'Business Development Executive']),
  T('Business Development Executive', ['business development manager', 'business development associate', 'bde', 'bdm', 'bda', 'business development officer'], ['Sales Executive', 'Inside Sales Executive']),
  T('Relationship Manager', ['relationship officer', 'relationship executive', 'wealth manager', 'customer relationship manager'], ['Sales Officer', 'Loan Officer']),
  T('Loan Officer', ['credit officer', 'loan executive', 'home loan executive', 'loan sales executive'], ['Relationship Manager', 'Credit Analyst']),
  T('Property Consultant', ['real estate consultant', 'real estate agent', 'real estate sales', 'property advisor'], ['Sales Executive']),
  T('Customer Support Executive', ['customer support', 'customer service executive', 'customer care executive', 'customer service associate', 'customer support associate', 'call center executive', 'call centre executive', 'voice process', 'non voice process', 'chat process', 'bpo', 'customer service representative'], ['Customer Success Associate', 'Telecaller']),
  T('Customer Success Associate', ['customer success manager', 'customer success executive', 'client success'], ['Customer Support Executive', 'Account Manager']),
  T('Telecaller', ['tele caller', 'telecalling executive', 'tele calling'], ['Customer Support Executive', 'Inside Sales Executive']),
  T('Store Manager', ['retail associate', 'retail sales associate', 'store executive', 'floor manager', 'cashier', 'retail store manager'], ['Retail Sales Associate', 'Cashier']),
  T('Event Manager', ['event coordinator', 'event executive', 'event planner'], ['Event Coordinator']),
  // money, people and operations
  T('Accountant', ['accounts executive', 'accounts assistant', 'accounts manager', 'bookkeeper', 'accounts officer', 'junior accountant', 'senior accountant', 'accounts payable executive', 'accounts receivable executive'], ['Accounts Executive', 'Accounts Payable Executive']),
  T('Chartered Accountant', ['ca inter', 'ca final', 'articleship', 'article assistant', 'semi qualified ca'], ['Audit Associate', 'Accountant']),
  T('Audit Associate', ['internal auditor', 'audit executive', 'audit assistant', 'statutory audit'], ['Internal Auditor', 'Accountant']),
  T('Financial Analyst', ['finance analyst', 'finance executive', 'fp&a analyst', 'investment analyst', 'equity research analyst', 'credit analyst', 'finance associate'], ['Finance Executive', 'Credit Analyst']),
  T('Company Secretary', ['cs executive', 'compliance executive', 'secretarial executive', 'compliance officer'], ['Compliance Executive', 'Legal Executive']),
  T('HR Executive', ['human resources executive', 'hr generalist', 'hr manager', 'hr associate', 'hr coordinator', 'hr business partner', 'hrbp', 'payroll executive', 'hr officer', 'human resource executive'], ['Recruiter', 'HR Generalist']),
  T('Recruiter', ['talent acquisition', 'technical recruiter', 'it recruiter', 'recruitment executive', 'hr recruiter', 'talent acquisition executive', 'talent acquisition specialist'], ['HR Executive', 'Talent Acquisition Executive']),
  T('Operations Executive', ['operations manager', 'operations associate', 'operations analyst', 'process associate', 'process executive'], ['Back Office Executive', 'Process Associate']),
  T('Back Office Executive', ['back office', 'data entry operator', 'data entry executive', 'computer operator', 'content moderator'], ['Operations Executive', 'Data Entry Operator']),
  T('Supply Chain Executive', ['supply chain analyst', 'supply chain manager', 'logistics executive', 'logistics coordinator', 'logistics manager', 'warehouse executive', 'inventory executive', 'store keeper', 'storekeeper', 'warehouse manager'], ['Logistics Executive', 'Procurement Executive']),
  T('Procurement Executive', ['purchase executive', 'purchase officer', 'purchase manager', 'procurement officer', 'procurement manager', 'buyer', 'sourcing executive'], ['Supply Chain Executive', 'Vendor Manager']),
  T('Admin Executive', ['administration executive', 'office administrator', 'office assistant', 'admin assistant', 'office coordinator', 'office manager', 'facility executive'], ['Front Office Executive', 'Executive Assistant']),
  T('Front Office Executive', ['receptionist', 'front desk executive', 'front office assistant', 'guest relations executive', 'guest service associate'], ['Admin Executive', 'Receptionist']),
  T('Executive Assistant', ['personal assistant', 'executive secretary', 'secretary to director'], ['Admin Executive']),
  // engineering and manufacturing
  T('Mechanical Engineer', ['mechanical engineering trainee', 'graduate engineer trainee mechanical', 'get mechanical'], ['Design Engineer', 'Production Engineer', 'Maintenance Engineer']),
  T('Design Engineer', ['mechanical design engineer', 'cad engineer', 'product design engineer', 'cae engineer'], ['Mechanical Engineer', 'CAD Engineer']),
  T('Production Engineer', ['manufacturing engineer', 'production supervisor', 'shift engineer', 'production executive'], ['Mechanical Engineer', 'Process Engineer']),
  T('Maintenance Engineer', ['maintenance supervisor', 'maintenance executive', 'utility engineer'], ['Mechanical Engineer', 'Electrical Engineer']),
  T('Process Engineer', ['process improvement engineer', 'industrial engineer'], ['Production Engineer', 'Quality Engineer']),
  T('Service Engineer', ['field service engineer', 'service technician', 'installation engineer', 'commissioning engineer'], ['Maintenance Engineer', 'Sales Engineer']),
  T('Quality Engineer', ['quality control engineer', 'qc engineer', 'qa qc engineer', 'quality inspector', 'quality executive', 'quality assurance executive', 'supplier quality engineer'], ['Quality Control Engineer', 'Production Engineer']),
  T('Draftsman', ['autocad draftsman', 'cad draftsman', 'draughtsman', 'drafting engineer'], ['AutoCAD Draftsman', 'Design Engineer']),
  T('Civil Engineer', ['site engineer', 'civil site engineer', 'structural engineer', 'site supervisor', 'construction engineer'], ['Site Engineer', 'Quantity Surveyor']),
  T('Quantity Surveyor', ['billing engineer', 'qs engineer', 'estimation engineer', 'planning engineer'], ['Civil Engineer', 'Billing Engineer']),
  T('Electrical Engineer', ['electrical design engineer', 'electrical maintenance engineer', 'electrical site engineer', 'electrical supervisor'], ['Maintenance Engineer', 'Electrical Design Engineer']),
  T('Electronics Engineer', ['embedded engineer', 'embedded software engineer', 'embedded developer', 'embedded systems engineer', 'hardware engineer', 'vlsi engineer', 'pcb design engineer', 'firmware engineer', 'design verification engineer'], ['Embedded Engineer', 'VLSI Engineer']),
  T('Chemical Engineer', ['production chemist', 'process chemist'], ['Process Engineer', 'Production Engineer']),
  T('Architect', ['junior architect', 'architectural assistant', 'architectural designer', 'project architect'], ['Interior Designer', '3D Visualiser']),
  // health, education, law, hospitality
  T('Teacher', ['tutor', 'faculty', 'lecturer', 'assistant professor', 'educator', 'subject matter expert', 'academic counsellor', 'primary teacher', 'math teacher', 'english teacher', 'science teacher'], ['Tutor', 'Academic Counsellor']),
  T('Corporate Trainer', ['soft skills trainer', 'technical trainer', 'learning and development executive', 'l&d executive'], ['Learning and Development Executive']),
  T('Fitness Trainer', ['personal trainer', 'gym trainer', 'yoga instructor', 'fitness coach'], ['Personal Trainer']),
  T('Staff Nurse', ['nurse', 'nursing officer', 'icu nurse', 'registered nurse'], ['Nursing Officer']),
  T('Pharmacist', ['retail pharmacist', 'hospital pharmacist'], ['Drug Safety Associate', 'Medical Representative']),
  T('Drug Safety Associate', ['pharmacovigilance associate', 'pharmacovigilance executive', 'pharmacovigilance', 'drug safety'], ['Clinical Research Associate', 'Medical Coder']),
  T('Clinical Research Associate', ['clinical research coordinator', 'clinical data coordinator', 'clinical research'], ['Drug Safety Associate']),
  T('Medical Coder', ['medical coding', 'certified medical coder'], ['Drug Safety Associate']),
  T('Medical Representative', ['medical rep', 'medical sales representative', 'pharma sales executive', 'medical sales executive'], ['Sales Officer']),
  T('Lab Technician', ['laboratory technician', 'lab assistant', 'microbiologist', 'lab analyst', 'qc chemist', 'qc analyst'], ['Microbiologist', 'QC Chemist']),
  T('Dietitian', ['nutritionist', 'clinical dietitian', 'diet consultant'], ['Nutritionist']),
  T('Physiotherapist', ['physio', 'physical therapist'], []),
  T('Counsellor', ['psychologist', 'counselor', 'career counsellor', 'student counsellor'], ['Academic Counsellor']),
  T('Legal Associate', ['lawyer', 'advocate', 'legal executive', 'legal counsel', 'legal advisor', 'associate advocate', 'paralegal', 'legal officer'], ['Legal Executive', 'Compliance Executive']),
  T('Chef', ['commis chef', 'commis', 'sous chef', 'chef de partie', 'cook', 'pastry chef', 'kitchen executive'], ['Commis Chef', 'Sous Chef']),
  T('Hospitality Executive', ['f&b executive', 'food and beverage executive', 'food and beverage associate', 'hotel management trainee', 'steward', 'banquet executive'], ['Front Office Executive', 'Guest Relations Executive']),
  T('Cabin Crew', ['flight attendant', 'air hostess', 'ground staff', 'airport ground staff', 'customer service agent airport'], ['Ground Staff']),
  T('Research Associate', ['research analyst', 'research assistant', 'research scientist', 'junior research fellow', 'research fellow'], ['Research Analyst']),
  T('Management Consultant', ['business consultant', 'strategy consultant', 'associate consultant', 'strategy analyst'], ['Business Analyst', 'Strategy Analyst']),
];
// a word just before "architect" that makes it a software role, not a buildings one
const NOT_BUILDINGS = /(solutions?|software|cloud|enterprise|data|technical|system|systems|security|network|salesforce|aws|azure|it)\s*$/;

// ---------- skills: [shown name, pattern]; the pattern is a plain phrase unless it starts with '/'
export const SKILLS = [
  ['Python', 'python'], ['Java', '/\\bjava\\b(?!\\s*script)/'], ['JavaScript', '/\\bjavascript\\b|\\bjs\\b/'], ['TypeScript', 'typescript'], ['C++', '/(?:^|[^a-z0-9])c\\+\\+/'], ['C#', '/(?:^|[^a-z0-9])c#/'],
  ['Go', '/\\bgolang\\b/'], ['Kotlin', 'kotlin'], ['Swift', '/\\bswift\\b(?!\\s*code)/'], ['PHP', 'php'], ['Ruby', '/\\bruby\\b/'], ['Rust', '/\\brust\\b(?!\\s*proof)/'], ['R', '/(?:^|[,|•·:;(]\\s*)r(?=\\s*(?:[,|•·;)]|$|programming|studio))/m'],
  ['SQL', '/\\bsql\\b/'], ['MySQL', 'mysql'], ['PostgreSQL', '/postgre\\s*sql|\\bpostgres\\b/'], ['MongoDB', '/mongo\\s*db/'], ['Oracle', '/\\boracle\\b/'],
  ['Excel', '/\\b(?:ms[\\s-]*|microsoft\\s+|advanced\\s+)?excel\\b(?!\\s*(?:lent|led|ling|s\\b))/'], ['VBA', '/\\bvba\\b|\\bmacros\\b/'], ['Power BI', '/power[\\s-]*bi\\b/'], ['Tableau', 'tableau'], ['Looker', 'looker'], ['SAS', '/\\bsas\\b/'], ['SPSS', 'spss'],
  ['Pandas', 'pandas'], ['NumPy', 'numpy'], ['Scikit-learn', '/scikit[\\s-]*learn|sklearn/'], ['TensorFlow', 'tensorflow'], ['PyTorch', 'pytorch'], ['Machine Learning', '/machine[\\s-]*learning/'], ['Deep Learning', '/deep[\\s-]*learning/'],
  ['NLP', '/\\bnlp\\b|natural language processing/'], ['Generative AI', '/generative\\s*ai|\\bgen\\s*ai\\b|\\bllms?\\b|langchain|prompt engineering/'], ['Statistics', '/\\bstatistics\\b|\\bstatistical\\b/'],
  ['Spark', '/\\b(?:apache\\s+|py)?spark\\b/'], ['Hadoop', 'hadoop'], ['Airflow', 'airflow'], ['Snowflake', 'snowflake'], ['Databricks', 'databricks'], ['ETL', '/\\betl\\b/'],
  ['React', '/\\breact(?:\\.?js)?\\b(?!\\s*native)/'], ['React Native', '/react[\\s-]*native/'], ['Angular', '/\\bangular(?:js)?\\b/'], ['Vue', '/\\bvue(?:\\.?js)?\\b/'], ['Next.js', '/\\bnext\\.?js\\b/'], ['Node.js', '/\\bnode(?:\\.?js)?\\b/'], ['Express', '/\\bexpress(?:\\.?js)?\\b(?!\\s*(?:delivery|interest|entry))/'],
  ['Django', 'django'], ['Flask', '/\\bflask\\b/'], ['Spring Boot', '/spring[\\s-]*boot/'], ['.NET', '/(?:^|[^a-z0-9])(?:asp)?\\.net\\b|\\bdot\\s*net\\b/'], ['HTML', '/\\bhtml5?\\b/'], ['CSS', '/\\bcss3?\\b/'], ['Tailwind', 'tailwind'], ['Bootstrap', '/\\bbootstrap\\b/'],
  ['WordPress', 'wordpress'], ['Shopify', 'shopify'], ['REST APIs', '/\\brest(?:ful)?\\s*apis?\\b/'], ['GraphQL', 'graphql'], ['Microservices', 'microservices'], ['Git', '/\\bgit(?:hub|lab)?\\b/'], ['Docker', 'docker'], ['Kubernetes', '/kubernetes|\\bk8s\\b/'],
  ['Jenkins', 'jenkins'], ['CI/CD', '/\\bci\\s*\\/\\s*cd\\b/'], ['Terraform', 'terraform'], ['AWS', '/\\baws\\b|amazon web services/'], ['Azure', '/\\bazure\\b/'], ['Google Cloud', '/\\bgcp\\b|google cloud/'], ['Linux', '/\\blinux\\b|\\bubuntu\\b/'], ['Shell scripting', '/shell\\s*scripting|\\bbash\\b/'],
  ['Networking', '/\\bccna\\b|\\bccnp\\b|\\btcp\\s*\\/?\\s*ip\\b|\\brouting\\b/'], ['Active Directory', '/active\\s*directory/'], ['ServiceNow', 'servicenow'], ['ITIL', '/\\bitil\\b/'], ['Jira', '/\\bjira\\b/'], ['Agile', '/\\bagile\\b|\\bscrum\\b/'],
  ['Selenium', 'selenium'], ['Cypress', '/\\bcypress\\b/'], ['Playwright', 'playwright'], ['JMeter', 'jmeter'], ['Postman', 'postman'], ['Appium', 'appium'], ['Manual testing', '/manual\\s*testing/'], ['API testing', '/api\\s*testing/'],
  ['Android', '/\\bandroid\\b/'], ['iOS', '/\\bios\\b/'], ['Flutter', 'flutter'], ['Unity', '/\\bunity\\s*(?:3d|engine)?\\b(?=.*(?:game|c#|3d|engine))|\\bunity3d\\b/'], ['Salesforce', 'salesforce'], ['SAP', '/\\bsap\\b/'],
  ['Figma', 'figma'], ['Adobe XD', '/adobe\\s*xd/'], ['Photoshop', 'photoshop'], ['Illustrator', '/\\billustrator\\b/'], ['InDesign', 'indesign'], ['CorelDRAW', '/corel\\s*draw/'], ['Canva', '/\\bcanva\\b/'],
  ['Premiere Pro', '/premiere\\s*pro|adobe premiere/'], ['After Effects', '/after\\s*effects/'], ['Final Cut Pro', '/final\\s*cut/'], ['DaVinci Resolve', '/davinci/'], ['Blender', '/\\bblender\\b/'], ['3ds Max', '/3ds\\s*max/'], ['SketchUp', '/sketch\\s*up/'], ['V-Ray', '/v[\\s-]*ray\\b/'],
  ['AutoCAD', '/auto\\s*cad/'], ['Revit', '/\\brevit\\b/'], ['STAAD Pro', '/staad/'], ['ETABS', '/\\betabs\\b/'], ['SolidWorks', '/solid\\s*works/'], ['CATIA', '/\\bcatia\\b/'], ['Creo', '/\\bcreo\\b|pro[\\s\\/-]*e\\b/'], ['Siemens NX', '/\\bunigraphics\\b|\\bnx\\s*(?:cad|\\d+)\\b|siemens\\s*nx/'],
  ['ANSYS', '/\\bansys\\b/'], ['MATLAB', 'matlab'], ['PLC', '/\\bplc\\b/'], ['SCADA', '/\\bscada\\b/'], ['Embedded C', '/embedded\\s*c\\b/'], ['Verilog', '/verilog|\\bvhdl\\b/'], ['GD&T', '/gd\\s*&\\s*t/'], ['Six Sigma', '/six\\s*sigma/'], ['Lean', '/\\blean\\s*(?:manufacturing|six|principles)/'], ['Kaizen', 'kaizen'],
  ['Primavera', 'primavera'], ['MS Project', '/ms\\s*project|microsoft\\s*project/'], ['MS Office', '/ms[\\s-]*office|microsoft\\s*office/'],
  ['SEO', '/\\bseo\\b/'], ['Google Ads', '/google\\s*ads|adwords/'], ['Meta Ads', '/meta\\s*ads|facebook\\s*ads|instagram\\s*ads/'], ['Google Analytics', '/google\\s*analytics|\\bga4\\b/'], ['Social media marketing', '/social\\s*media\\s*(?:marketing|management)/'], ['Email marketing', '/e-?mail\\s*marketing|mailchimp/'],
  ['Content writing', '/content\\s*writing/'], ['Copywriting', 'copywriting'], ['HubSpot', 'hubspot'], ['Zoho', '/\\bzoho\\b/'], ['CRM', '/\\bcrm\\b/'],
  ['Tally', '/\\btally\\b/'], ['GST', '/\\bgst\\b/'], ['TDS', '/\\btds\\b/'], ['Income tax', '/income\\s*tax|\\bitr\\b/'], ['Accounts payable', '/accounts?\\s*payable/'], ['Accounts receivable', '/accounts?\\s*receivable/'], ['Bank reconciliation', '/bank\\s*reconcil/'],
  ['Financial modelling', '/financial\\s*model/'], ['Valuation', '/\\bvaluations?\\b/'], ['Ind AS', '/ind\\s*as\\b|\\bifrs\\b/'], ['Auditing', '/\\baudit(?:ing)?\\b/'], ['Payroll', '/\\bpayroll\\b/'],
  ['Recruitment', '/\\brecruitment\\b|\\bsourcing\\b|talent\\s*acquisition/'], ['Onboarding', '/\\bonboarding\\b/'], ['Lead generation', '/lead\\s*generation/'], ['Cold calling', '/cold\\s*calling/'], ['B2B sales', '/b2b\\s*sales/'],
  ['Inventory management', '/inventory\\s*(?:management|control)/'], ['Procurement', '/\\bprocurement\\b/'], ['Vendor management', '/vendor\\s*management/'], ['Logistics', '/\\blogistics\\b/'], ['Data entry', '/data\\s*entry/'], ['Typing', '/typing\\s*speed|\\bwpm\\b/'],
  ['Pharmacovigilance', 'pharmacovigilance'], ['GMP', '/\\bgmp\\b/'], ['HPLC', '/\\bhplc\\b/'], ['ICD-10', '/icd[\\s-]*10/'],
];

// skills that point to a title worth searching
const SKILL_TITLE = { 'Power BI': 'Power BI Developer', Tableau: 'Power BI Developer', Java: 'Java Developer', Python: 'Python Developer', React: 'React Developer', Angular: 'Angular Developer',
  'Node.js': 'Node.js Developer', '.NET': '.NET Developer', PHP: 'PHP Developer', Flutter: 'Flutter Developer', Android: 'Android Developer', Salesforce: 'Salesforce Developer', SAP: 'SAP Consultant',
  Tally: 'Accountant', GST: 'Accountant', AutoCAD: 'Draftsman', SolidWorks: 'Design Engineer', CATIA: 'Design Engineer', Revit: 'Architect', SEO: 'SEO Executive', 'Google Ads': 'Performance Marketing Executive',
  'Meta Ads': 'Performance Marketing Executive', Figma: 'UI/UX Designer', Photoshop: 'Graphic Designer', Illustrator: 'Graphic Designer', CorelDRAW: 'Graphic Designer', 'Premiere Pro': 'Video Editor',
  'After Effects': 'Video Editor', Selenium: 'Automation Test Engineer', 'Manual testing': 'QA Engineer', AWS: 'Cloud Engineer', Docker: 'DevOps Engineer', Kubernetes: 'DevOps Engineer', 'Machine Learning': 'Data Scientist',
  Excel: 'MIS Executive', Recruitment: 'Recruiter', Payroll: 'HR Executive', 'Data entry': 'Back Office Executive', Pharmacovigilance: 'Drug Safety Associate', PLC: 'Electrical Engineer', 'Embedded C': 'Electronics Engineer' };

// ---------- cities: shown name, words that place someone there, and how each job site writes it
const C = (name, words, li, naukri) => ({ name, words: [name.toLowerCase(), ...words], li, naukri });
export const CITIES = [
  C('Mumbai', ['bombay', 'navi mumbai', 'thane', 'andheri', 'powai', 'borivali', 'vashi', 'malad', 'goregaon', 'bandra', 'dadar', 'kurla', 'mulund', 'ghatkopar', 'kandivali', 'chembur', 'panvel', 'dombivli'], 'Mumbai, Maharashtra, India', 'mumbai'),
  C('Pune', ['pimpri', 'chinchwad', 'hinjewadi', 'hinjawadi', 'kharadi', 'hadapsar', 'baner', 'wakad', 'viman nagar', 'kothrud', 'magarpatta', 'aundh', 'pcmc'], 'Pune, Maharashtra, India', 'pune'),
  C('Bengaluru', ['bangalore', 'koramangala', 'whitefield', 'electronic city', 'hsr layout', 'indiranagar', 'marathahalli', 'jayanagar', 'btm layout', 'yelahanka', 'hebbal', 'bellandur'], 'Bengaluru, Karnataka, India', 'bengaluru'),
  C('Hyderabad', ['secunderabad', 'gachibowli', 'hitech city', 'hi-tech city', 'madhapur', 'kondapur', 'kukatpally', 'ameerpet', 'begumpet'], 'Hyderabad, Telangana, India', 'hyderabad'),
  C('Chennai', ['madras', 'velachery', 'tambaram', 'guindy', 'sholinganallur', 'anna nagar', 'porur', 't nagar', 'adyar'], 'Chennai, Tamil Nadu, India', 'chennai'),
  C('Delhi', ['new delhi', 'dwarka', 'rohini', 'saket', 'laxmi nagar', 'janakpuri', 'pitampura', 'karol bagh', 'delhi ncr'], 'Delhi, India', 'delhi-ncr'),
  C('Gurugram', ['gurgaon'], 'Gurugram, Haryana, India', 'gurugram'),
  C('Noida', ['greater noida'], 'Noida, Uttar Pradesh, India', 'noida'),
  C('Kolkata', ['calcutta', 'salt lake', 'howrah', 'new town', 'rajarhat'], 'Kolkata, West Bengal, India', 'kolkata'),
  C('Ahmedabad', ['gandhinagar'], 'Ahmedabad, Gujarat, India', 'ahmedabad'),
  C('Jaipur', [], 'Jaipur, Rajasthan, India', 'jaipur'), C('Lucknow', [], 'Lucknow, Uttar Pradesh, India', 'lucknow'),
  C('Chandigarh', ['mohali', 'panchkula', 'zirakpur'], 'Chandigarh, India', 'chandigarh'), C('Indore', [], 'Indore, Madhya Pradesh, India', 'indore'),
  C('Bhopal', [], 'Bhopal, Madhya Pradesh, India', 'bhopal'), C('Nagpur', [], 'Nagpur, Maharashtra, India', 'nagpur'), C('Nashik', ['nasik'], 'Nashik, Maharashtra, India', 'nashik'),
  C('Aurangabad', ['chhatrapati sambhajinagar', 'sambhajinagar'], 'Aurangabad, Maharashtra, India', 'aurangabad'), C('Surat', [], 'Surat, Gujarat, India', 'surat'),
  C('Vadodara', ['baroda'], 'Vadodara, Gujarat, India', 'vadodara'), C('Rajkot', [], 'Rajkot, Gujarat, India', 'rajkot'), C('Kochi', ['cochin', 'ernakulam', 'kakkanad'], 'Kochi, Kerala, India', 'kochi'),
  C('Thiruvananthapuram', ['trivandrum', 'technopark'], 'Thiruvananthapuram, Kerala, India', 'thiruvananthapuram'), C('Coimbatore', [], 'Coimbatore, Tamil Nadu, India', 'coimbatore'),
  C('Madurai', [], 'Madurai, Tamil Nadu, India', 'madurai'), C('Mysuru', ['mysore'], 'Mysuru, Karnataka, India', 'mysuru'), C('Mangaluru', ['mangalore'], 'Mangaluru, Karnataka, India', 'mangaluru'),
  C('Visakhapatnam', ['vizag'], 'Visakhapatnam, Andhra Pradesh, India', 'visakhapatnam'), C('Vijayawada', [], 'Vijayawada, Andhra Pradesh, India', 'vijayawada'),
  C('Bhubaneswar', [], 'Bhubaneswar, Odisha, India', 'bhubaneswar'), C('Patna', [], 'Patna, Bihar, India', 'patna'), C('Ranchi', [], 'Ranchi, Jharkhand, India', 'ranchi'),
  C('Guwahati', [], 'Guwahati, Assam, India', 'guwahati'), C('Dehradun', [], 'Dehradun, Uttarakhand, India', 'dehradun'), C('Ludhiana', [], 'Ludhiana, Punjab, India', 'ludhiana'),
  C('Kanpur', [], 'Kanpur, Uttar Pradesh, India', 'kanpur'), C('Raipur', [], 'Raipur, Chhattisgarh, India', 'raipur'), C('Goa', ['panaji', 'margao', 'vasco'], 'Goa, India', 'goa'),
];

// ---------- helpers
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function phraseRe(p) {   // "ui ux designer" also matches "UI/UX Designer", "UI-UX designer"
  const body = p.split(/\s+/).map(esc).join('[\\s\\-/&]*');
  const pre = /^[a-z0-9]/.test(p) ? '\\b' : '(?:^|[^a-z0-9])', post = /[a-z0-9]$/.test(p) ? '\\b' : '(?![a-z0-9])';
  return new RegExp(pre + body + post, 'g');
}
const skillRe = pat => pat.startsWith('/') ? new RegExp(pat.slice(1, pat.lastIndexOf('/')), 'g' + pat.slice(pat.lastIndexOf('/') + 1).replace('g', '')) : phraseRe(pat);
const TITLE_RES = TITLES.map(t => ({ t, res: t.syn.map(phraseRe) }));
const SKILL_RES = SKILLS.map(([name, pat]) => ({ name, re: skillRe(pat) }));
const CITY_RES = CITIES.map(c => ({ c, res: c.words.map(phraseRe) }));
export const byTitle = name => TITLES.find(t => t.title.toLowerCase() === String(name).toLowerCase());

export function normalise(text) {
  return String(text || '').replace(/\r/g, '').replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"').replace(/[‐‑‒–—―]/g, '-').replace(/\u00a0/g, ' ')
    .split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n');
}

// ---------- sections: which heading each line sits under
const HW = '(?:work experience|professional experience|relevant experience|industry experience|experience|experiences|employment history|employment|work history|career history|internships?|education|educational qualifications?|academic qualifications?|academic details|academics?|qualifications?|technical skills|key skills|core skills|skills|skill set|projects?|academic projects|key projects|certifications?|certificates|courses|achievements|awards|languages|hobbies|interests|personal details|personal information|personal profile|declaration|summary|profile|profile summary|professional summary|career objective|objective|about me|extra[\\s-]?curricular(?: activities)?|activities|publications|references|trainings?|strengths|contact|contact details|tools|software skills)';
const HEAD = new RegExp(`^[^a-z0-9]{0,3}${HW}(?:\\s*(?:&|and|/|,)\\s*${HW})?\\s*[:|-]?\\s*$`);
function sectionOf(h) {
  if (/experience|employment|work history|career history/.test(h)) return 'exp';   // "Experience & Internships": each internship entry is skipped on its own
  if (/intern/.test(h)) return 'intern';
  if (/education|academic|qualification/.test(h)) return 'edu';
  if (/skill|tools/.test(h)) return 'skills';
  if (/project/.test(h)) return 'projects';
  if (/summary|profile|objective|about me/.test(h)) return 'summary';
  return 'other';
}
export function lineSections(lines) {
  let cur = 'top'; const out = [];
  lines.forEach((l, i) => {
    const low = l.toLowerCase();
    if (l.length <= 48 && HEAD.test(low) && !/\d{4}/.test(low)) { cur = sectionOf(low); out.push('head'); return; }
    out.push(cur === 'top' ? (i < 8 ? 'top' : 'other') : cur);
  });
  return out;
}

// ---------- roles
const SEEKING = /seeking|looking for|aspiring|aspire|want to work|to work as|role as|position as|career as|opportunit|objective/;
export function findTitles(lines, secs) {
  const score = new Map();
  lines.forEach((l, i) => {
    const low = l.toLowerCase(), s = secs[i];
    if (s === 'head') return;
    const w = s === 'top' ? 6 : s === 'summary' ? (SEEKING.test(low) ? 5 : 2) : s === 'exp' ? (/intern/.test(low) ? 2 : 3) : s === 'intern' ? 2 : s === 'edu' || s === 'projects' || s === 'skills' ? 0.5 : (SEEKING.test(low) ? 4 : 1);
    const hits = [];   // [title, start, end] for every match on this line
    for (const { t, res } of TITLE_RES) for (const re of res) {
      re.lastIndex = 0; let m;
      while ((m = re.exec(low))) {
        if (t.title === 'Architect' && NOT_BUILDINGS.test(low.slice(0, m.index))) continue;
        const st = m.index + (/^[a-z0-9]/.test(m[0]) ? 0 : 1); hits.push([t.title, st, m.index + m[0].length]);
      }
    }
    // "Marketing Executive" inside "Digital Marketing Executive" is the longer title, not a second one
    const inside = h => hits.some(o => o[0] !== h[0] && o[1] <= h[1] && o[2] >= h[2] && o[2] - o[1] > h[2] - h[1]);
    for (const title of new Set(hits.filter(h => !inside(h)).map(h => h[0]))) score.set(title, (score.get(title) || 0) + w);
  });
  // a specific title beats the general one it sits inside ("Senior Data Analyst" is not also "Data Analyst"? it is; but "SAP FICO Consultant" is not "Accountant")
  return [...score].map(([title, s]) => ({ title, score: s })).sort((a, b) => b.score - a.score);
}

// ---------- skills
export function findSkills(lines, secs) {
  const found = new Map();
  lines.forEach((l, i) => {
    const low = l.toLowerCase(), w = secs[i] === 'skills' ? 3 : secs[i] === 'exp' || secs[i] === 'projects' ? 2 : 1;
    for (const { name, re } of SKILL_RES) {
      re.lastIndex = 0; const m = re.exec(low);
      if (m) { const f = found.get(name) || { name, score: 0, first: i * 1e4 + m.index }; f.score += w; found.set(name, f); }
    }
  });
  // a framework already names its language: keep both, but don't let "Java" come from "JavaScript" (handled in the pattern)
  if (found.has('React Native')) { const r = found.get('React'); if (r && r.score <= found.get('React Native').score) found.delete('React'); }
  return [...found.values()].sort((a, b) => b.score - a.score || a.first - b.first).map(f => f.name);
}

// ---------- years worked, from the date ranges under the experience heading
const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const DATE_TOKEN = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?[\s,'-]*((?:19|20)\d{2}|'\d{2})\b|\b(\d{1,2})\s*[\/.-]\s*((?:19|20)\d{2})\b|\b((?:19|20)\d{2})\b|\b(present|current(?:ly)?|now|today|ongoing|date)\b/g;
const SEP = /^\s*(?:-|to|till|until|~)\s*$/;
function tokens(line) {
  const out = []; let m; DATE_TOKEN.lastIndex = 0;
  while ((m = DATE_TOKEN.exec(line))) {
    let t;
    if (m[1]) t = { mon: MON[m[1].slice(0, 3)], year: m[2].startsWith("'") ? 2000 + +m[2].slice(1) : +m[2], monKnown: true };
    else if (m[3]) { const mo = +m[3] - 1; if (mo < 0 || mo > 11) continue; t = { mon: mo, year: +m[4], monKnown: true }; }
    else if (m[5]) t = { mon: 0, year: +m[5], monKnown: false };
    else t = { now: true };
    out.push({ ...t, s: m.index, e: m.index + m[0].length });
  }
  return out;
}
export function rangesIn(line, now = new Date()) {
  const low = line.toLowerCase(), tk = tokens(low), out = [];
  for (let i = 0; i + 1 < tk.length; i++) {
    const a = tk[i], b = tk[i + 1];
    if (a.now || !SEP.test(low.slice(a.e, b.s))) continue;
    const start = a.year * 12 + a.mon;
    let end;
    if (b.now) end = now.getFullYear() * 12 + now.getMonth() + 1;
    else end = b.monKnown ? b.year * 12 + b.mon + 1 : b.year * 12 + (a.monKnown ? a.mon : 0);
    if (end > start && end - start < 12 * 45 && a.year >= 1970) out.push([start, end]);
    i++;
  }
  return out;
}
const DEGREE = /\bb\.?\s?tech\b|\bb\.?\s?e\.?(?=\s|,|$)|bachelor|master'?s? (?:of|in)|\bm\.?\s?tech\b|\bmba\b|\bb\.?\s?com\b|\bm\.?\s?com\b|\bb\.?\s?sc\b|\bm\.?\s?sc\b|\bbca\b|\bmca\b|\bb\.?\s?a\.?(?=\s|,|$)|\bdegree\b|\bdiploma\b|\bcgpa\b|\bgpa\b|percentage|\bhsc\b|\bssc\b|class (?:x|xii|10|12)\b|\b(?:10|12)th\b|\bpgdm\b|\bph\.?d\b/;
const SCHOOLING = /university|college|school|institute|academy|vidyalaya/;
export function findYears(lines, secs, now = new Date()) {
  const ivs = [], loose = []; let sawExp = false;
  // an entry is an internship if its own line, or the header lines just above it (back to the previous dated line), say so
  const internEntry = i => {
    if (/\bintern(ship)?\b/.test(lines[i].toLowerCase())) return true;
    for (let k = i - 1; k >= Math.max(0, i - 2); k--) { const l = lines[k].toLowerCase(); if (rangesIn(l, now).length || /^[•·▪●\-*]/.test(l)) break; if (/\bintern(ship)?\b/.test(l)) return true; }
    return false;
  };
  lines.forEach((l, i) => {
    const low = l.toLowerCase();
    if (secs[i] === 'exp') {
      sawExp = true;
      if (internEntry(i) || DEGREE.test(low)) return;
      ivs.push(...rangesIn(l, now));
    } else if (!['edu', 'intern', 'head', 'projects', 'skills'].includes(secs[i])) {   // no experience heading: keep dated lines that don't look like study
      const near = [lines[i - 2], lines[i - 1], l].join(' ').toLowerCase();
      if (!internEntry(i) && !DEGREE.test(near) && !SCHOOLING.test(near)) loose.push(...rangesIn(l, now));
    }
  });
  if (!sawExp && loose.length) ivs.push(...loose);
  let months = 0;
  if (ivs.length) {   // overlapping jobs count once
    ivs.sort((a, b) => a[0] - b[0]); let [s, e] = ivs[0];
    for (const [a, b] of ivs.slice(1)) { if (a <= e) e = Math.max(e, b); else { months += e - s; [s, e] = [a, b]; } }
    months += e - s;
  }
  // what they wrote about themselves: "3+ years of experience", "Experience: 4 years"
  let said = null;
  for (let i = 0; i < Math.min(lines.length, 30); i++) {
    const low = lines[i].toLowerCase(), m2 = low.match(/\b(?:total\s+|work\s+)?experience\s*[:\-]\s*(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)/);
    if (m2) { said = parseFloat(m2[1]); break; }
    const m = low.match(/(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)(?:\s*(?:and|&)\s*\d{1,2}\s*months?)?\s*(?:of\s*)?(?:(?:total|overall|work|professional|industry|hands[\s-]*on|relevant)\s*)?(?:experience|exp\b)/);
    if (m) { said = parseFloat(m[1]); break; }
  }
  const fresherWord = lines.some(l => /\bfresher\b|recent graduate|final[\s-]*year student|seeking (?:an? )?(?:entry|first)/i.test(l));
  let years = null, from = null;
  // dates under an experience heading are the most current ("Present" counts up to today); what they wrote comes next
  if (sawExp && months) { years = Math.round(months / 6) / 2; from = 'dates'; }
  else if (said != null) { years = said; from = 'said'; }
  else if (months) { years = Math.round(months / 6) / 2; from = 'guess'; }
  else if (fresherWord) { years = 0; from = 'fresher'; }
  else if (sawExp) { years = 0; from = 'dates'; }
  return { years, months, from };
}

// ---------- city: the contact lines at the top decide; otherwise the most mentioned
export function findCity(lines, secs) {
  const score = new Map();
  lines.forEach((l, i) => {
    const low = l.toLowerCase(), w = i < 12 && secs[i] !== 'edu' ? 5 : secs[i] === 'edu' ? 0.3 : 1;
    for (const { c, res } of CITY_RES) if (res.some(re => { re.lastIndex = 0; return re.test(low); })) score.set(c.name, (score.get(c.name) || 0) + w);
  });
  const best = [...score].sort((a, b) => b[1] - a[1])[0];
  return best && best[1] >= 1 ? best[0] : null;
}

// ---------- the whole read
export function readResume(text, now = new Date()) {
  const lines = normalise(text).split('\n').filter(Boolean), secs = lineSections(lines);
  const titles = findTitles(lines, secs), skills = findSkills(lines, secs), exp = findYears(lines, secs, now), city = findCity(lines, secs);
  const top = titles[0]?.score || 0;
  let picked = titles.filter(t => t.score >= Math.max(3, top * 0.5)).slice(0, 2).map(t => t.title);
  if (!picked.length && titles[0] && titles[0].score >= 2) picked = [titles[0].title];
  const fromSkills = [...new Set(skills.filter(s => s !== 'Excel').map(s => SKILL_TITLE[s]).filter(Boolean))];
  if (!picked.length && !fromSkills.length && skills.includes('Excel')) fromSkills.push(SKILL_TITLE.Excel);   // Excel is on every resume: only a last guess
  if (!picked.length && fromSkills.length) picked = [fromSkills[0]];
  const also = [...new Set([...picked.flatMap(p => byTitle(p)?.also || []), ...titles.slice(0, 5).map(t => t.title), ...fromSkills])].filter(t => !picked.includes(t)).slice(0, 6);
  return { titles: picked, also, found: titles, skills: skills.slice(0, 12), years: exp.years, months: exp.months, yearsFrom: exp.from, city, chars: lines.join(' ').length };
}

// ---------- job-site searches (links only: every site does its own search, and nothing about the resume is sent)
export const AGES = { '1': { li: 'r86400', days: 1 }, '3': { li: 'r259200', days: 3 }, '7': { li: 'r604800', days: 7 }, any: { li: '', days: 0 } };
const slug = s => s.toLowerCase().replace(/\+/g, 'p').replace(/#/g, 'sharp').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function liLevels(y) { if (y == null) return ''; if (y < 1) return '1,2'; if (y < 3) return '2,3'; if (y < 7) return '3,4'; if (y < 13) return '4'; return '4,5'; }
export function cityInfo(name) { return CITIES.find(c => c.name === name) || null; }
export function searchLinks({ title, city = null, remote = false, years = null, age = '7', skills = [] }) {
  const q = [title, ...skills].join(' '), c = remote ? null : cityInfo(city), a = AGES[age] || AGES['7'], y = years == null ? null : Math.floor(years);
  const enc = encodeURIComponent, out = [];
  // LinkedIn
  const li = new URLSearchParams({ keywords: q, location: c ? c.li : 'India' });
  if (a.li) li.set('f_TPR', a.li);
  if (liLevels(y)) li.set('f_E', liLevels(y));
  if (remote) li.set('f_WT', '2');
  out.push({ site: 'LinkedIn', key: 'li', url: 'https://www.linkedin.com/jobs/search/?' + li.toString() });
  // Naukri
  const nk = new URLSearchParams({ k: q.toLowerCase() });
  if (c) nk.set('l', c.naukri.replace(/-/g, ' '));
  if (y != null) nk.set('experience', String(Math.min(y, 30)));
  if (a.days) nk.set('jobAge', String(a.days));
  if (remote) nk.set('wfhType', '2');
  out.push({ site: 'Naukri', key: 'nk', url: `https://www.naukri.com/${slug(q)}-jobs${c ? '-in-' + c.naukri : ''}?` + nk.toString() });
  // Indeed
  const ind = new URLSearchParams({ q, l: remote ? 'Remote' : c ? c.name : 'India' });
  if (a.days) ind.set('fromage', String(a.days));
  out.push({ site: 'Indeed', key: 'in', url: 'https://in.indeed.com/jobs?' + ind.toString() });
  // Google's own jobs search, which also pulls from company career pages
  out.push({ site: 'Google', key: 'gj', url: 'https://www.google.com/search?' + new URLSearchParams({ q: `${q} jobs ${remote ? 'remote India' : c ? 'in ' + c.name : 'in India'}`, udm: '8' }).toString() });
  // foundit
  const fi = new URLSearchParams({ query: q });
  if (c) fi.set('locations', c.name);
  if (y != null) fi.set('experienceRanges', `${y}~${y}`);
  out.push({ site: 'foundit', key: 'fi', url: 'https://www.foundit.in/srp/results?' + fi.toString() });
  return out;
}

// one line to paste into any job site's search box
export function booleanText(titles, skills = []) {
  const q = s => (/\s/.test(s) ? `"${s}"` : s);
  const t = titles.length > 1 ? `(${titles.map(q).join(' OR ')})` : titles.map(q).join('');
  return skills.length ? `${t} AND (${skills.slice(0, 4).map(q).join(' OR ')})` : t;
}
