import React, { useEffect, useState } from 'react';
import {
  FiArrowLeft, FiArrowUpRight, FiBookOpen, FiCheckCircle, FiEdit3, FiCreditCard,
  FiFileText, FiGrid, FiPrinter, FiUser, FiUsers
} from 'react-icons/fi';
import './SchoolPreview.css';

const tabs = [
  ['fees', 'Fee desk', FiCreditCard],
  ['reportCard', 'Report cards', FiBookOpen],
  ['seating', 'Exam seating', FiGrid],
  ['ai', 'Teacher AI', FiEdit3],
  ['tc', 'Certificates', FiFileText],
  ['attendance', 'Attendance', FiUsers]
];

const fees = [
  ['Tuition fee', 14500],
  ['Computer and science lab', 2800],
  ['School transport', 3200],
  ['Examination fee', 1500]
];
const marks = [
  ['English', 74, 19, 'A1'], ['Mathematics', 78, 20, 'A1'],
  ['Science', 72, 19, 'A1'], ['Social science', 76, 19, 'A1']
];
const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0
});

function PrintSample() {
  function print(event) {
    const sheet = event.currentTarget.closest('.portal-demo');
    sheet.setAttribute('data-print', '');
    window.addEventListener('afterprint', () => sheet.removeAttribute('data-print'), { once: true });
    window.print();
  }
  return <button type="button" className="demo-button" onClick={print}><FiPrinter />Print sample</button>;
}

function Student({ name, details }) {
  return <div className="demo-student">
    <span className="demo-avatar"><FiUser /></span>
    <div><strong>{name}</strong><p>{details}</p></div>
  </div>;
}

function FeeDesk() {
  const [selected, setSelected] = useState(() => fees.map(() => true));
  const [method, setMethod] = useState('UPI');
  const [receipt, setReceipt] = useState(false);
  const items = fees.filter((_, index) => selected[index]);
  const total = items.reduce((sum, [, amount]) => sum + amount, 0);

  return <div className="demo-fees">
    <div className="demo-card">
      <div className="demo-between">
        <h3>{receipt ? 'Sample fee receipt' : 'Student fee collection'}</h3>
        <span className="demo-tag">Term 2</span>
      </div>
      <Student name="Aarav Sharma" details="Class 10-A · Roll 14 · Admission 2026-0142" />
      <div className="demo-fee-lines">
        <div className="demo-between demo-label"><span>Fee head</span><span>Amount</span></div>
        {fees.map(([name, amount], index) => receipt && !selected[index] ? null : (
          <label key={name} className="demo-between demo-fee-line">
            <span>{!receipt && <input type="checkbox" checked={selected[index]} aria-label={name}
              onChange={() => setSelected(current => current.map((value, i) => i === index ? !value : value))} />}
              {name}</span>
            <strong>{currency.format(amount)}</strong>
          </label>
        ))}
      </div>
    </div>
    <div className="demo-card demo-summary">
      <h3>{receipt ? 'Receipt details' : 'Payment summary'}</h3>
      <div className="demo-balance" aria-live="polite">
        <span>{receipt ? 'Receipt total' : 'Amount payable'}</span>
        <strong>{currency.format(total)}</strong>
        <span>{items.length} of {fees.length} fee heads selected</span>
      </div>
      {receipt ? <>
        <div className="demo-between"><span>Payment method</span><strong>{method}</strong></div>
        <p role="status">Sample only. No payment has been taken.</p>
        <PrintSample />
        <button type="button" className="demo-link" onClick={() => setReceipt(false)}><FiArrowLeft />Edit selection</button>
      </> : <>
        <label className="demo-field">Payment method
          <select value={method} onChange={event => setMethod(event.target.value)}>
            {['UPI', 'Cash', 'Card', 'Bank transfer', 'Cheque'].map(option => <option key={option}>{option}</option>)}
          </select>
        </label>
        <button type="button" className="demo-button" disabled={!total} onClick={() => setReceipt(true)}>
          <FiFileText /> Preview receipt
        </button>
        <p className="demo-note">{total ? 'No payment will be taken.' : 'Select a fee to preview the receipt.'}</p>
      </>}
    </div>
  </div>;
}

function ReportCard() {
  const total = marks.reduce((sum, [, theory, internal]) => sum + theory + internal, 0);
  return <div className="demo-card">
    <div className="demo-between"><h3>Annual report card</h3>
      <span className="demo-tag">Overall {(total / marks.length).toFixed(2)}%</span>
    </div>
    <Student name="Aarav Sharma" details="Class 10-A · Roll 14 · CBSE" />
    <table className="demo-marks">
      <thead><tr><th>Subject</th><th>Theory<br />/ 80</th><th>Internal<br />/ 20</th><th>Total<br />/ 100</th><th>Grade</th></tr></thead>
      <tbody>{marks.map(([subject, theory, internal, grade]) => (
        <tr key={subject}><th scope="row">{subject}<span className="demo-grade"> · {grade}</span></th><td>{theory}</td><td>{internal}</td>
          <td><strong>{theory + internal}</strong></td><td>{grade}</td></tr>
      ))}</tbody>
    </table>
    <div className="demo-between demo-end"><p>Art education, work education and physical education · A</p><PrintSample /></div>
  </div>;
}

function Seating() {
  const [room, setRoom] = useState('3');
  return <div className="demo-card">
    <div className="demo-between">
      <h3>Exam seating plan</h3>
      <select aria-label="Exam hall" value={room} onChange={event => setRoom(event.target.value)}>
        <option value="3">Hall 3</option><option value="4">Hall 4</option>
      </select>
      <span className="demo-print-label">Hall {room}</span>
    </div>
    <p>Students from classes 10-A and 9-B sit in alternate seats.</p>
    <div className="demo-seats">
      {Array.from({ length: 12 }, (_, i) => {
        const row = Math.floor(i / 4);
        const senior = (row + i) % 2 === 0;
        const roll = (senior ? 1001 : 9001) + Math.floor(i / 2) + (room === '4' ? 6 : 0);
        return <div key={i} className={senior ? 'demo-seat senior' : 'demo-seat'}>
          <small>Desk {'ABC'[row]}{i % 4 + 1}</small>
          <strong>Class {senior ? '10-A' : '9-B'}</strong><span>Roll {roll}</span>
        </div>;
      })}
    </div>
    <PrintSample />
  </div>;
}

function LessonPlan() {
  return <div className="demo-card">
    <div className="demo-between"><h3>Reflection of light</h3><span className="demo-tag">Class 10 · Physics</span></div>
    <p>Sample lesson from Teacher AI · 45 minutes</p>
    <dl className="demo-list">{[
      ['0–10 min', 'Compare the reflections on both sides of a spoon.'],
      ['10–25 min', 'Draw the principal axis, focus and centre of curvature.'],
      ['25–35 min', 'Estimate the focal length of a concave mirror in groups.'],
      ['35–45 min', 'Check understanding with a short quiz.']
    ].map(([time, task]) => <div key={time}><dt>{time}</dt><dd>{task}</dd></div>)}</dl>
    <div className="demo-callout">
      <strong>Practice question</strong>
      <p>Where should you place an object so a concave mirror forms an image of the same size?</p>
      <details><summary>Show answer</summary>At the centre of curvature of the mirror.</details>
    </div>
  </div>;
}

function Certificate() {
  return <div className="demo-card">
    <div className="demo-between"><h3>Transfer certificate</h3><span className="demo-tag">Sample · TC-2026-088</span></div>
    <Student name="Priya Patel" details="Class 12 · Science" />
    <dl className="demo-list">
      <div><dt>Parents</dt><dd>Meera Patel and Rajesh Patel</dd></div>
      <div><dt>Reason for leaving</dt><dd>Completed higher secondary education</dd></div>
      <div><dt>Conduct</dt><dd>Very good</dd></div>
      <div><dt>Fees paid through</dt><dd>March 2026</dd></div>
    </dl>
    <div className="demo-between"><p>For illustration only. This sample is not an issued certificate.</p><PrintSample /></div>
  </div>;
}

function Attendance() {
  return <div className="demo-card">
    <div className="demo-between"><h3>Morning attendance</h3><span className="demo-tag">Class 10-A</span></div>
    <p>RFID check-ins · Main gate</p>
    <dl className="demo-list">
      <div><dt>7:51 am</dt><dd>Aarav Sharma · Present</dd></div>
      <div><dt>7:54 am</dt><dd>Ananya Singh · Present</dd></div>
    </dl>
    <div className="demo-callout"><strong>Parent notification preview</strong><p>Aarav checked in at the main gate at 7:51 am.</p></div>
  </div>;
}

const panels = { fees: FeeDesk, reportCard: ReportCard, seating: Seating, ai: LessonPlan, tc: Certificate, attendance: Attendance };

export default function SchoolPreview({ id, portalUrl, schoolName = 'ArionSchool ERP', logoUrl = '/arionschool.svg', includeAttendance = false, initialTab = 'fees' }) {
  const [active, setActive] = useState(initialTab);
  const Panel = panels[active];

  // A direct link can arrive before React has mounted the anchor.
  useEffect(() => {
    if (window.location.hash === '#' + id) {
      document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
    }
  }, [id]);

  return <section id={id} className="portal-demo" aria-label="School portal preview">
    <div className="demo-wrap">
      <div className="demo-intro">
        <h2>Explore the school portal</h2>
        <p>Try a school workflow with sample records. Your school data stays unchanged.</p>
      </div>
      <div className="home-preview">
        <div className="demo-bar demo-between">
          <div className="demo-brand"><img src={logoUrl} alt="" /><strong>{schoolName}</strong></div>
          <a className="demo-link" href={portalUrl}>Open portal <FiArrowUpRight /></a>
        </div>
        <div className="demo-tabs" role="group" aria-label="Preview modules">
          {tabs.filter(([key]) => includeAttendance || key !== 'attendance').map(([key, title, Icon]) => (
            <button type="button" key={key} aria-pressed={key === active} onClick={() => setActive(key)}>
              <Icon aria-hidden="true" />{title}
            </button>
          ))}
        </div>
        <div className="demo-workspace">
          <Panel />
          <p className="demo-disclaimer"><FiCheckCircle />Sample data only</p>
        </div>
      </div>
    </div>
  </section>;
}
