# Regenerates the fixture CSVs in the raw AMOS export format. Run from test/remarkAudit/fixtures: python3 ../make_fixtures.py
import csv,io
def w(name, header, rows):
    f=io.StringIO(); wr=csv.writer(f, lineterminator='\r\n', quoting=csv.QUOTE_MINIMAL)
    wr.writerow(header); [wr.writerow(r) for r in rows]
    open(name,'w',encoding='utf-8',newline='').write(f.getvalue())
def th(n):
    s=str(n); out=''
    while len(s)>3: out="'"+s[-3:]+out; s=s[:-3]
    return s+out
w('scope.csv',['z_WP_ID','z_WP_NO','z_WP_DESC','event_perfno_i','ac_registr','type'],[
  [th(1108502),'A357-250826-CHK-Y01','A357 CHECK Y01 25/08/2026',th(8904592),'A357','M'],
  [th(1200001),'A601-051226-TEST','A601 TEST 05/12/2026',th(9000001),'A601','PD'],
  [th(1200001),'A601-051226-TEST','A601 TEST 05/12/2026',th(9000002),'A601','M'],
  [th(1200001),'A601-051226-TEST','A601 TEST 05/12/2026',th(9000003),'A601','M'],
  [th(1200001),'A601-051226-TEST','A601 TEST 05/12/2026',th(9000004),'A601','M'],
  [th(1200001),'A601-051226-TEST','A601 TEST 05/12/2026',th(9000005),'A601','M'],
])
P='Remarks were modified to:'
L1='19/12/2026 - VAE01111 - SHIFT 1: STEPS 1-10 DONE'
L2='19/12/2026 - VAE01111 - NOTED: WAITING FOR PARTS, ETA 20/12'
L3='18/12/2026 - VAE01111 - JOB OPENED, PANEL 312AR REMOVED FOR ACCESS'
NEW='20/12/2026 - VAE02222 - SHIFT 2: COMPLETED STEPS 11-20, CLOSED.'
full=P+'<br/>'+L1+'<br/>'+L2+'<br/>'+L3
cut=(P+'<br/>'+NEW+'<br/>'+L1+'<br/>'+L2+'<br/>'+L3)[:255]
assert len(cut)==255 and L2 in cut and L3 not in cut
later=P+'<br/>'+NEW+'<br/>'+L1+'<br/>'+L3
w('infos.csv',['z_HIST_OBJECT_TYPE','z_HIST_OBJECT_ID','z_HIST_INFO_ID','z_HIST_INFO_SIGN','z_HIST_INFO_DATE','z_HIST_INFO_TIME','z_HIST_INFO_PC','z_HIST_INFO_IP','z_HIST_INFO_ACTION'],[
  ['WO',th(8904592),th(5858411),'VAE03243',th(19987),'327','VAE-NO-DOCTEAM4','10.4.101.49',P+'<br/>QC DONE'],
  ['WO',th(8904592),th(5886591),'VAE02537',th(20073),'644','VAE-QA-LONGTT','10.4.104.70',P+'<br/>ABCDCE<br/><br/>QC DONE'],
  ['WO',th(9000001),th(5900001),'VAE00500',th(20063),'493','PC-1','10.0.0.1',P+'<br/>05/12/2026: GSGT BY VAE03224.'],
  ['WO',th(9000001),th(5900002),'VAE02205',th(20066),'428','PC-2','10.0.0.2',P+'<br/>QC OK (VAE02205)<br/>05/12/2026: GSGT BY VAE03224.'],
  ['WO',th(9000002),th(5900010),'VAE01111',th(20076),'300',' ',' ',full],
  ['WO',th(9000002),th(5900011),'VAE02222',th(20077),'301','PC-3','10.0.0.3',cut],
  ['WO',th(9000002),th(5900012),'VAE03333',th(20077),'500','PC-4','10.0.0.4',later],
  # Requests for QC: answered by an inspector later (9000004), never answered (9000005)
  ['WO',th(9000004),th(5900030),'VAE06666',th(20070),'600','PC-7','10.0.0.7',P+'<br/>12/12: CHỜ QC ĐÓN TÀU'],
  ['WO',th(9000004),th(5900031),'VAE02205',th(20070),'700','PC-2','10.0.0.2',P+'<br/>QC OK VAE02205<br/>12/12: CHỜ QC ĐÓN TÀU'],
  ['WO',th(9000005),th(5900040),'VAE06666',th(20071),'600','PC-7','10.0.0.7',P+'<br/>WAIT QC'],
  ['WO',th(9000003),th(5900020),'VAE05555',th(19988),'540','PC-5','10.0.0.5',P+'<br/>21/09 QC OK VAE05555<br/>20/09: Step 1 to 12 Done'],
])
def xml(rows):
    def row(tx,rec,text):
        v='newValue' if tx=='INSERT' else 'oldValue'
        t=f'<column><name>text</name><{v}>{text}</{v}><mimeType>ALPHANUM</mimeType></column>'
        return (f'<row><datetime>1789961316533</datetime><transactionType>{tx}</transactionType>'
                f'<column><name>event_perfno_i</name><primaryKey>true</primaryKey><{v}>9000003</{v}><mimeType>WO</mimeType></column>'
                f'<column><name>recno</name><primaryKey>true</primaryKey><{v}>{rec}</{v}><mimeType>INT</mimeType></column>{t}</row>')
    return ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><businessObjectChanges version="1">'
            '<table><datetime>1789961316533</datetime><name>wo_remarks</name>'+''.join(row(*r) for r in rows)+'</table>'
            '<table><datetime>1789961316534</datetime><name>time_captured_additional</name><row><datetime>1</datetime><transactionType>INSERT</transactionType>'
            '<column><name>remarks</name><newValue>not a wo remark</newValue><mimeType>ALPHANUM</mimeType></column></row></table></businessObjectChanges>')
w('revisions.csv',['z_HIST_OBJECT_TYPE','z_HIST_OBJECT_ID','z_HIST_REV_ID','z_HIST_REV_SIGN','z_HIST_REV_DATE','z_HIST_REV_TIME','z_HIST_REV_PC','z_HIST_REV_IP','z_HIST_REV_XML'],[
  ['WO',th(9000003),th(57584300),'VAE04444',th(19987),'600','PC-6','10.0.0.6',xml([('INSERT',1,'20/09: Step 1 to 10 Done')])],
  ['WO',th(9000003),th(57584307),'VAE05555',th(19988),'540','PC-5','10.0.0.5',xml([('DELETE',1,'20/09: Step 1 to 10 Done'),('INSERT',1,'21/09 QC OK VAE05555'),('INSERT',2,'20/09: Step 1 to 12 Done')])],
])
w('current.csv',['event_perfno_i','recno','text','mutator','mutation','mutation_time'],[
  [th(8904592),'1','ABCDCE','VAE02537',th(20073),th(38641366)],
  [th(8904592),'2',' ','VAE02537',th(20073),th(38641371)],
  [th(8904592),'3','QC DONE','VAE02537',th(20073),th(38641372)],
  [th(9000003),'1','21/09 QC OK VAE05555','VAE05555',th(19988),th(32400000)],
  [th(9000003),'2','20/09: Step 1 to 12 Done','VAE05555',th(19988),th(32400000)],
])

w('qc_inspectors.csv',['VAECO ID','Họ tên'],[['VAE02205','QC A'],['VAE05555','QC B']])
