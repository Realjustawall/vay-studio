export const boards = [
  ['shift-handoff','Shift Handoff','replace','Pass unfinished work from one shift to the next.',['Incoming requests','Follow-up','Completed handoff']],
  ['field-trip-plan','Field Trip Plan','map-route','Organize preparation, packing and the return checklist.',['Preparation','Packing','Departure','Return']],
  ['kitchen-prep','Kitchen Prep','tools-kitchen-2','Plan prep tasks for service and cleaning.',['Before service','During service','Closing']],
  ['event-runbook','Event Runbook','checklist','Keep a working checklist for each stage of the event.',['Setup','Guests','Event delivery','Breakdown']],
  ['release-checklist','Release Checklist','rocket','Track verification and rollout decisions in separate durable lists.',['Verification','Rollout','Follow-up']],
  ['client-onboarding','Client Onboarding','user-plus','Track materials, kickoff, and account setup.',['Intake','Kickoff','Access setup','Acceptance']],
  ['weekly-practice','Weekly Practice','calendar-week','Separate practice preparation from review notes.',['Practice goals','Review']],
  ['repair-customer-care','Repair Customer Care','device-mobile','Coordinate intake, service checks and pickup.',['Intake','Diagnostic check','Customer pickup']],
  ['garden-planning','Garden Planning','plant','Record tasks for beds, watering and repairs.',['Beds','Watering','Repairs']],
  ['volunteer-checkin','Volunteer Check-in','users-group','Keep assignment and follow-up lists for volunteer shifts.',['Assignments','Check-in','Follow-up','Closeout']]
];

export const budgets = [
  ['travel-envelope','Travel Envelope','plane','Keep a running travel reserve with a separate list of trip expenses.',
    [['Travel reserve',0]],'Travel expense','description:t,day:d,amount:m,settled:b'],
  ['home-renovation','Renovation Reserve','home','Manage separate materials and labor reserves and record vendor estimates.',
    [['Materials reserve',0],['Labor reserve',0]],'Vendor estimates','vendor:t,quote:m,expires:d?,accepted:b'],
  ['device-fund','Device Replacement Fund','device-laptop','Track replacement savings and purchases by device.',
    [['Replacement reserve',0]],'Device purchases','device:t,bought:d,cost:m,serial:t?'],
  ['club-dues','Club Dues Ledger','users','Track a dues reserve, completed dues payments and payment dates.',
    [['Dues reserve',0]],'Dues payments','member:t,period:t,paid:m,received:d'],
  ['studio-purchases','Studio Purchase Funds','briefcase','Split operational and equipment funds and track purchase requests.',
    [['Operating fund',0],['Equipment fund',0]],'Purchase requests','request:t!,department:t,amount:m,approved:b'],
  ['transport-expenses','Transport Expenses','car','Keep a travel allowance and document each reimbursable journey.',
    [['Travel allowance',0]],'Journey claims','journey:t,day:d,distance:q,claimed:m,reimbursed:b'],
  ['maintenance-petty-cash','Maintenance Petty Cash','cash','Record cash changes and keep supporting expense records.',
    [['Workshop cash',0]],'Expense vouchers','voucher:t!,purchase:t,paid:m,day:d,verified:b'],
  ['classroom-fund','Classroom Fund','school','Allocate materials and activity funds and track receipts.',
    [['Materials fund',0],['Activity fund',0]],'Receipt register','receipt:t!,category:t,amount:m,day:d,recorded:b']
];

export const files = [
  ['csv-quality-review','CSV Quality Review','file-spreadsheet','Open a delimited file and note data issues during review.',
    ['csv','board']],
  ['archive-audit','Archive Audit','archive','Choose an archive and retain a list of items requiring follow-up.',
    ['folder','board']],
  ['report-validation','Report Validation','file-check','Browse source documents, review a CSV report, and keep a verification queue.',
    ['folder','csv','board']],
  ['field-data-station','Field Data Station','map-pin','Inspect a collected dataset and organize named site records.',
    ['csv','records'],'site-id:t!,site:t,day:d,observations:q'],
  ['receipt-desk','Receipt Validation Desk','receipt','Review a source folder and enter receipt metadata and exact amounts.',
    ['folder','records'],'receipt:t!,date:d,merchant:t,total:m,verified:b'],
  ['spreadsheet-handoff','Spreadsheet Handoff','file-export','Inspect the working file and record the next operator and handoff date.',
    ['csv','records','board'],'handoff:t!,operator:t,scheduled:d,acknowledged:b']
];

export const studios = [
  ['audio-review','Audio Review Desk','headphones','Listen to local audio and record review notes by asset.',
    ['media','records'],'asset:t!,reviewer:t,note:t,reviewed:b'],
  ['picture-selection','Picture Selection Desk','photo','Preview local still images and log selection decisions.',
    ['media','records','board'],'frame:t!,rating:q,selected:b,notes:t?'],
  ['video-delivery-review','Video Delivery Review','video','Open local clips and review their delivery folder and task list.',
    ['media','folder','board']],
  ['operations-debug','Operations Debugger','bug','Step through an operational quantity calculation and review the exact result.',
    ['vm','board'],[12,3,2]],
  ['measurement-inspection','Measurement Inspection','ruler-measure','Inspect calculations and compare them with imported measurements.',
    ['vm','csv'],[8,4,0]],
  ['media-diagnostics','Media Diagnostics','activity','Inspect a local media library, calculate frame counts and record follow-up.',
    ['media','vm','board'],[24,5,2]]
];
