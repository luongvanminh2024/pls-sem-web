/* Sample data for the prototype. ALL NUMBERS ARE ILLUSTRATIVE — not real seminr output. */
window.DEMO = (function () {
  const columns = ['CUEX1','CUEX2','CUEX3','CUSA1','CUSA2','CUSA3','CUSCO','CUSL1','CUSL2','CUSL3',
    'IMAG1','IMAG2','IMAG3','IMAG4','IMAG5','PERQ1','PERQ2','PERQ3','PERQ4','PERQ5','PERQ6','PERQ7','PERV1','PERV2'];
  // deterministic pseudo-random 1..10 values
  let s = 7;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const rows = [];
  for (let i = 0; i < 40; i++) rows.push(columns.map(() => Math.max(1, Math.min(10, Math.round(5.5 + rnd() * 5 - (rnd() * 2))))));
  const imputed = [
    { row: 4, col: 'IMAG2', value: 7.41 }, { row: 17, col: 'IMAG2', value: 7.41 },
    { row: 9, col: 'CUEX3', value: 7.62 }, { row: 2, col: 'PERV1', value: 6.95 }, { row: 31, col: 'PERV1', value: 6.95 }
  ];

  // Diagram (canvas coordinates in a 960×560 viewBox)
  const model = {
    constructs: [
      { id: 'Image', x: 230, y: 140, mode: 'reflective', side: 'left', ind: ['IMAG1','IMAG2','IMAG3','IMAG4','IMAG5'] },
      { id: 'Expectation', x: 230, y: 410, mode: 'reflective', side: 'left', ind: ['CUEX1','CUEX2','CUEX3'] },
      { id: 'Satisfaction', x: 500, y: 140, mode: 'reflective', side: 'top', ind: ['CUSA1','CUSA2','CUSA3'] },
      { id: 'Value', x: 500, y: 410, mode: 'reflective', side: 'bottom', ind: ['PERV1','PERV2'] },
      { id: 'Loyalty', x: 780, y: 250, mode: 'reflective', side: 'right', ind: ['CUSL1','CUSL2','CUSL3'] },
      { id: 'Complaints', x: 700, y: 500, mode: 'reflective', side: 'right', ind: ['CUSCO'] }
    ],
    paths: [
      { id: 'IE', from: 'Image', to: 'Expectation' },
      { id: 'IS', from: 'Image', to: 'Satisfaction' },
      { id: 'EV', from: 'Expectation', to: 'Value' },
      { id: 'ES', from: 'Expectation', to: 'Satisfaction' },
      { id: 'VS', from: 'Value', to: 'Satisfaction' },
      { id: 'SL', from: 'Satisfaction', to: 'Loyalty' },
      { id: 'CL', from: 'Complaints', to: 'Loyalty' }
    ],
    mods: [{ id: 'M1', moderator: 'Complaints', path: 'SL' }, { id: 'M2', moderator: 'Complaints', path: 'VS' }],
    hocs: []
  };

  const res = {
    paths: { IE: [0.505, 9.84, 0.000], IS: [0.179, 3.12, 0.002], EV: [0.422, 7.21, 0.000], ES: [0.064, 1.21, 0.226],
      VS: [0.558, 10.92, 0.000], SL: [0.489, 7.66, 0.000], IL: [0.206, 3.05, 0.002], CL: [0.071, 1.12, 0.262], M1: [-0.087, 1.98, 0.048], M2: [0.041, 0.82, 0.412] },
    r2: { Expectation: [0.255, 0.252], Value: [0.178, 0.175], Satisfaction: [0.672, 0.668], Loyalty: [0.457, 0.450] },
    loadings: { IMAG1: 0.717, IMAG2: 0.565, IMAG3: 0.657, IMAG4: 0.771, IMAG5: 0.745, CUEX1: 0.775, CUEX2: 0.655, CUEX3: 0.784,
      PERV1: 0.914, PERV2: 0.904, CUSA1: 0.792, CUSA2: 0.843, CUSA3: 0.856, CUSL1: 0.833, CUSL2: 0.239, CUSL3: 0.842, CUSCO: 1.000 },
    reliability: [
      ['Image', 0.723, 0.740, 0.815, 0.471], ['Expectation', 0.652, 0.664, 0.783, 0.548], ['Satisfaction', 0.777, 0.784, 0.871, 0.693],
      ['Value', 0.789, 0.802, 0.904, 0.826], ['Loyalty', 0.536, 0.758, 0.761, 0.522], ['Complaints', 1, 1, 1, 1]
    ],
    htmtNames: ['Image', 'Expectation', 'Satisfaction', 'Value', 'Loyalty', 'Complaints'],
    htmt: [
      [null], [0.712, null], [0.784, 0.611, null], [0.553, 0.594, 0.871, null], [0.698, 0.502, 0.808, 0.647, null], [0.552, 0.331, 0.711, 0.468, 0.621, null]
    ],
    fl: [
      [0.686], [0.505, 0.740], [0.590, 0.436, 0.832], [0.432, 0.422, 0.690, 0.909], [0.523, 0.358, 0.611, 0.509, 0.723], [0.481, 0.268, 0.629, 0.401, 0.481, 1.000]
    ],
    vifInner: [['Image → Satisfaction', 1.69], ['Expectation → Satisfaction', 1.62], ['Value → Satisfaction', 1.35], ['Satisfaction → Loyalty', 1.36], ['Complaints → Loyalty', 1.36]],
    vifOuter: [['IMAG1', 1.45], ['IMAG2', 1.21], ['IMAG3', 1.52], ['IMAG4', 1.94], ['IMAG5', 1.77], ['CUSA1', 1.43], ['CUSA2', 1.72], ['CUSA3', 1.66], ['PERV1', 1.83], ['PERV2', 1.83]],
    indirect: [['Image → Expectation → Satisfaction', 0.032, 0.034, -0.019, 0.089, 0.236], ['Expectation → Value → Satisfaction', 0.235, 0.236, 0.158, 0.315, 0.000],
      ['Image → Expectation → Value → Satisfaction', 0.119, 0.120, 0.075, 0.170, 0.000], ['Image → Satisfaction → Loyalty', 0.088, 0.089, 0.031, 0.152, 0.004],
      ['Value → Satisfaction → Loyalty', 0.273, 0.274, 0.188, 0.362, 0.000]],
    f2: [['Image → Satisfaction', 0.064], ['Expectation → Satisfaction', 0.008], ['Value → Satisfaction', 0.703], ['Satisfaction → Loyalty', 0.256], ['Complaints → Loyalty', 0.007]],
    predict: [['CUSL1', 0.214, 1.912, 1.954, 1.401, 1.432], ['CUSL2', 0.037, 2.611, 2.598, 2.104, 2.091], ['CUSL3', 0.261, 1.733, 1.781, 1.298, 1.344]],
    mga: [['Image → Satisfaction', 0.171, 0.193, -0.022, 0.812], ['Value → Satisfaction', 0.601, 0.512, 0.089, 0.341], ['Satisfaction → Loyalty', 0.402, 0.566, -0.164, 0.047]]
  };

  const adminModels = [
    { id: 'k7Q2xP9vLm4RtW8a', name: 'Mô hình mobi', created: '15-12-2026 20:16', level: 3, size: '412 KB', on: true },
    { id: 'Zp3cN8wQe1Hk5Ty2', name: 'Ẩn danh 15-12-2026 18:02', level: 1, size: '6 KB', on: true },
    { id: 'Rb9mT2kLq7Vx4Nd1', name: 'Luận văn – Ý định mua', created: '14-12-2026 09:41', level: 2, size: '1,2 MB', on: true },
    { id: 'Ya6sD3fGh8Jk2Lm9', name: 'TAM ngân hàng số', created: '12-12-2026 22:10', level: 3, size: '868 KB', on: false },
    { id: 'Wq1eR4tYu7Io0Pa3', name: 'Ẩn danh 10-12-2026 14:55', level: 1, size: '4 KB', on: true },
    { id: 'Hn5bV2cX9zA6sD1f', name: 'Hài lòng sinh viên', created: '08-12-2026 16:30', level: 2, size: '540 KB', on: true },
    { id: 'Gt7yU3iO1pL9kJ4h', name: 'Mô hình thử MGA', created: '02-12-2026 11:12', level: 3, size: '2,4 MB', on: true }
  ];
  adminModels[1].created = '15-12-2026 18:02'; adminModels[4].created = '10-12-2026 14:55';
  // owner: null = anonymous (link only); otherwise the account email
  const owners = [null, null, 'lan@truong.edu.vn', 'minh.tran@truong.edu.vn', null, 'lan@truong.edu.vn', 'minh.tran@truong.edu.vn'];
  adminModels.forEach((m, i) => { m.owner = owners[i]; m.priv = !!owners[i] && i !== 5; });
  const users = [
    { name: 'Quản trị viên', email: 'admin@example.com', role: 'admin', created: '01-12-2026', active: true },
    { name: 'Nguyễn Thị Lan', email: 'lan@truong.edu.vn', role: 'user', created: '05-12-2026', active: true },
    { name: 'Trần Văn Minh', email: 'minh.tran@truong.edu.vn', role: 'user', created: '09-12-2026', active: true },
    { name: 'Lê Hoàng Anh', email: 'anh.le@truong.edu.vn', role: 'user', created: '12-12-2026', active: false }
  ];

  const runsPerDay = [12, 18, 9, 22, 31, 27, 14, 8, 19, 25, 33, 41, 29, 37];
  const errors = [
    ['15-12-2026 19:48', 'PLS', 'Biến ẩn "Trust" chưa có biến quan sát'],
    ['15-12-2026 11:02', 'Bootstrap', 'Hết thời gian chạy tối đa (120 giây)'],
    ['14-12-2026 21:37', 'Đọc file', 'Cột "Ghi chú" không phải số'],
    ['13-12-2026 08:15', 'MGA', 'Nhóm "Nữ" chỉ có 18 dòng, quá ít để chạy']
  ];

  return { columns, rows, imputed, model, res, adminModels, users, runsPerDay, errors };
})();

/* Footer information (copyright, licence, address, contact).
   FAKE SAMPLE VALUES for the prototype — in the real app these come from the database (admin settings). */
window.SITE_INFO = {
  owner: { vi: 'Nhóm phát triển PLS-SEM (SemInR) Web', en: 'PLS-SEM (SemInR) Web team' },
  address: { vi: '123 Đường Mẫu, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh, Việt Nam', en: '123 Sample Street, Ben Nghe Ward, District 1, Ho Chi Minh City, Vietnam' },
  email: 'lienhe@plssem-web.example',
  phone: '(028) 1234 5678',
  hours: { vi: 'Thứ Hai – Thứ Sáu, 8:00 – 17:00', en: 'Monday – Friday, 8:00 – 17:00' },
  licence: { vi: 'Giấy phép thiết lập trang thông tin điện tử số 000/GP-STTTT do Sở TT&TT TP.HCM cấp ngày 01/01/2026', en: 'Website licence no. 000/GP-STTTT issued by the HCMC Department of Information and Communications on 01/01/2026' },
  responsible: { vi: 'Chịu trách nhiệm nội dung: Nguyễn Văn A', en: 'Content responsibility: Nguyen Van A' },
  year: 2026
};
