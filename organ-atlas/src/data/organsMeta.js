export const ORGANS_META = [
  {
    id: 'heart',
    catalogNo: 'ATL-01',
    systemZh: '循環系統',
    systemEn: 'Cardiovascular System',
    titleZh: '心臟與雙循環瓣膜動力',
    titleEn: 'Human Heart & Cardiac Cycle',
    subtitle: '四腔室收縮、房室瓣／半月瓣開合與竇房結電傳導',
    accentHex: '#d94a58',
    scaleNote: '巨觀解剖切面 ＋ 電生理脈衝',
    tags: ['心動週期', '瓣膜力學', '肺循環', '體循環', '竇房結'],
    summary:
      '心臟是雙泵同步運轉的肌性器官：右側將缺氧血泵向肺部交換氣體，左側則以高壓將含氧血經主動脈輸送全身，整個節律由竇房結精準起搏。',
    defaultCamera: { pos: [0.3, 0.5, 6.8], target: [0, 0.05, 0] },
    presets: [
      { id: 'rest', label: '靜息狀態', values: { bpm: 72, contractility: 1.0 }, note: '副交感神經主導，充盈時間充裕，心輸出量約 5.0 L/min。' },
      { id: 'cardio', label: '有氧運動', values: { bpm: 132, contractility: 1.35 }, note: '交感神經活化，心肌收縮力與心率同步提升以供應肌肉需氧。' },
      { id: 'tachy', label: '心搏過速警示', values: { bpm: 175, contractility: 1.15 }, note: '舒張期過度縮短，心室充盈量下降，心臟耗氧急遽增加。' },
    ],
    controls: [
      { key: 'bpm', label: '心率 (Heart Rate)', unit: 'BPM', min: 45, max: 185, step: 1, defaultValue: 72 },
      { key: 'contractility', label: '心肌收縮力 (Inotropy)', unit: '×', min: 0.6, max: 1.5, step: 0.05, defaultValue: 1.0 },
    ],
    computeMetrics(p) {
      const bpm = p.bpm ?? 72;
      const c = p.contractility ?? 1.0;
      // Stroke volume drops slightly at very high BPM due to shorter diastole
      const fillFactor = bpm > 140 ? Math.max(0.65, 1 - (bpm - 140) * 0.006) : 1;
      const sv = Math.round(70 * c * fillFactor);
      const co = ((bpm * sv) / 1000).toFixed(1);
      const ef = Math.min(82, Math.round(58 * c * fillFactor));
      return [
        { label: '心輸出量 CO', value: co, unit: 'L/min', status: bpm > 155 ? 'alert' : bpm > 110 ? 'elevated' : 'normal' },
        { label: '每搏輸出 SV', value: sv, unit: 'mL', status: sv < 55 ? 'alert' : 'normal' },
        { label: '射血分數 EF', value: ef, unit: '%', status: ef < 50 ? 'alert' : 'normal' },
      ];
    },
    steps: [
      {
        title: '竇房結起搏與心房收縮',
        detail: '右心房頂端的竇房結發出動作電位，電訊號迅速傳遍左右心房，心房收縮將最後 20% 血液壓入心室，房室瓣完全開啟。',
        phaseRange: [0.0, 0.25],
        camera: { pos: [-1.4, 1.3, 5.2], target: [-0.55, 0.7, 0.1] },
        focusHotspot: 'sa_node',
      },
      {
        title: '等容收縮與房室瓣關閉',
        detail: '電訊號經房室結與浦金氏纖維抵達心室壁，心室壓力瞬間攀升並衝關二尖瓣與三尖瓣，產生第一心音「咚 (S1)」。',
        phaseRange: [0.25, 0.45],
        camera: { pos: [0.2, 0.0, 5.4], target: [0.1, -0.2, 0.1] },
        focusHotspot: 'mitral_valve',
      },
      {
        title: '心室射血：雙循環齊發',
        detail: '左心室壓破主動脈壓、右心室壓破肺動脈壓，半月瓣敞開；鮮紅含氧血衝入主動脈弓，暗藍缺氧血奔向肺動脈幹。',
        phaseRange: [0.45, 0.72],
        camera: { pos: [1.5, 1.4, 5.5], target: [0.2, 0.85, 0] },
        focusHotspot: 'aorta',
      },
      {
        title: '心室舒張與半月瓣回關',
        detail: '心室射血結束開始舒張，主動脈與肺動脈血液回衝關上瓣膜產生第二心音「噠 (S2)」，心室重新進入充盈期。',
        phaseRange: [0.72, 1.0],
        camera: { pos: [0.3, 0.5, 6.8], target: [0, 0.05, 0] },
        focusHotspot: 'left_ventricle',
      },
    ],
    hotspots: [
      {
        id: 'sa_node',
        nameZh: '竇房結',
        nameEn: 'Sinoatrial (SA) Node',
        position: [-0.72, 0.92, 0.36],
        role: '心臟天然節律點，位於右心房上腔靜脈入口附近。',
        mechanism: '其節律細胞能自發去極化，每分鐘穩定發放 60–100 次電脈衝，經節間路徑傳遞至房室結。',
        clinical: '功能退化可能導致病竇症候群（心搏過緩），嚴重時需植入人工心律調節器。',
      },
      {
        id: 'aorta',
        nameZh: '主動脈弓',
        nameEn: 'Aortic Arch',
        position: [0.15, 1.55, 0.05],
        role: '人體最大彈性動脈，承接左心室射出的高壓含氧血。',
        mechanism: '管壁富含彈性纖維，收縮期膨脹儲能、舒張期回彈維持穩定的舒張壓與冠狀動脈灌流。',
        clinical: '長期高血壓與動脈硬化可能引發主動脈瘤或致命的主動脈剝離。',
      },
      {
        id: 'pulmonary_artery',
        nameZh: '肺動脈幹',
        nameEn: 'Pulmonary Trunk',
        position: [-0.25, 1.15, 0.55],
        role: '將右心室的缺氧血送往左右兩側肺臟進行氣體交換。',
        mechanism: '屬於低阻力血管系統，出口處由肺動脈半月瓣防止血液逆流回右心室。',
        clinical: '下肢深層靜脈血栓脫落卡住分支會造成急性肺栓塞。',
      },
      {
        id: 'mitral_valve',
        nameZh: '二尖瓣／房室瓣',
        nameEn: 'Mitral & Tricuspid Valves',
        position: [0.36, 0.12, 0.34],
        role: '單向瓣膜，確保血液僅由心房流向心室，杜絕收縮期逆流。',
        mechanism: '由腱索連於乳頭肌，心室收縮時乳頭肌緊繃拉住瓣葉避免外翻脫垂。',
        clinical: '瓣膜閉鎖不全會引起血液逆流與心雜音，長期加重心房負荷。',
      },
      {
        id: 'left_ventricle',
        nameZh: '左心室心肌壁',
        nameEn: 'Left Ventricle Myocardium',
        position: [0.68, -0.78, 0.35],
        role: '體循環主動力泵，心肌厚度約為右心室的三倍。',
        mechanism: '收縮時產生約 120 mmHg 壓力，將含氧血推向大腦與全身末梢組織。',
        clinical: '冠狀動脈阻塞造成左心室心肌壞死，將顯著降低射血分數並引發心衰竭。',
      },
    ],
  },

  {
    id: 'lungs',
    catalogNo: 'ATL-02',
    systemZh: '呼吸系統',
    systemEn: 'Respiratory System',
    titleZh: '肺葉通氣與肺泡氣體擴散',
    titleEn: 'Lungs & Alveolar Gas Exchange',
    subtitle: '橫膈膜負壓通氣、支氣管樹導氣與肺泡微血管膜 O₂/CO₂ 交換',
    accentHex: '#4db6d6',
    scaleNote: '巨觀胸腔力學 ＋ 放大肺泡微血管',
    tags: ['負壓呼吸', '橫膈膜', '肺泡擴散', '血紅素結合'],
    summary:
      '呼吸結合巨觀的壓力泵與微觀的薄膜擴散：橫膈膜下降產生胸內負壓吸入空氣，氣體直達三億個肺泡，透過僅 0.5 微米厚的氣血屏障完成氧氣與二氧化碳交換。',
    defaultCamera: { pos: [0.4, 0.4, 7.8], target: [0.45, 0.0, 0] },
    presets: [
      { id: 'calm', label: '平靜呼吸', values: { respRate: 14, airwayOpen: 1.0 }, note: '潮氣容積約 500 mL，氣道順暢，血氧飽和度維持 98–99%。' },
      { id: 'run', label: '跑步深呼吸', values: { respRate: 30, airwayOpen: 1.15 }, note: '橫膈膜大幅收縮，通氣量激增，加速二氧化碳排出與氧氣攝取。' },
      { id: 'asthma', label: '支氣管痙攣', values: { respRate: 26, airwayOpen: 0.45 }, note: '細支氣管平滑肌收縮使氣道阻力劇增，氣流受阻且血氧偏低。' },
    ],
    controls: [
      { key: 'respRate', label: '呼吸頻率 (Resp. Rate)', unit: '次/分', min: 8, max: 38, step: 1, defaultValue: 14 },
      { key: 'airwayOpen', label: '氣道暢通度 (Patency)', unit: '%', min: 0.4, max: 1.2, step: 0.05, defaultValue: 1.0, displayScale: 100 },
    ],
    computeMetrics(p) {
      const rr = p.respRate ?? 14;
      const open = p.airwayOpen ?? 1.0;
      const tidal = Math.round(480 * Math.min(1.3, open * (0.85 + rr * 0.012)));
      const mv = ((rr * tidal) / 1000).toFixed(1);
      const spo2 = Math.min(100, Math.max(84, Math.round(98 - Math.max(0, 0.85 - open) * 28)));
      return [
        { label: '分鐘通氣量 VE', value: mv, unit: 'L/min', status: rr > 28 ? 'elevated' : 'normal' },
        { label: '動脈血氧 SpO₂', value: spo2, unit: '%', status: spo2 < 93 ? 'alert' : 'normal' },
        { label: '氣道阻力', value: (1.5 / open).toFixed(1), unit: 'cmH₂O/L/s', status: open < 0.65 ? 'alert' : 'normal' },
      ];
    },
    steps: [
      {
        title: '橫膈膜收縮與胸內負壓',
        detail: '圓頂狀橫膈膜收縮並向下拉平，胸腔容積擴大，依據波以耳定律使肺泡壓低於大氣壓。',
        phaseRange: [0.0, 0.28],
        camera: { pos: [-1.1, -0.5, 6.2], target: [-0.9, -0.8, 0] },
        focusHotspot: 'diaphragm',
      },
      {
        title: '空氣經支氣管樹分流深入',
        detail: '富含氧氣的空氣順氣壓梯度經氣管軟骨環與左右支氣管分枝，加溫濕潤後灌入肺泡囊。',
        phaseRange: [0.28, 0.52],
        camera: { pos: [-1.0, 1.0, 5.4], target: [-0.95, 0.75, 0] },
        focusHotspot: 'bronchial_tree',
      },
      {
        title: '肺泡微血管膜雙向擴散',
        detail: '放大視窗中，氧氣分子穿過肺泡上皮與微血管內皮結合血紅素（藍轉紅），同時血液中的 CO₂ 逆向擴散進入肺泡。',
        phaseRange: [0.52, 0.78],
        camera: { pos: [2.2, 0.35, 3.8], target: [2.0, 0.15, 0] },
        focusHotspot: 'alveoli_micro',
      },
      {
        title: '彈性回縮與呼氣排碳',
        detail: '橫膈膜放鬆回升，肺組織憑藉自身彈性纖維與表面張力自然回縮，將高濃度 CO₂ 氣體排出體外。',
        phaseRange: [0.78, 1.0],
        camera: { pos: [0.4, 0.4, 7.8], target: [0.45, 0.0, 0] },
        focusHotspot: 'lung_parenchyma',
      },
    ],
    hotspots: [
      {
        id: 'bronchial_tree',
        nameZh: '氣管與支氣管樹',
        nameEn: 'Trachea & Bronchial Tree',
        position: [-0.95, 1.32, 0.12],
        role: '由 C 型透明軟骨支撐的剛性氣道，層層分叉超過 20 代。',
        mechanism: '內襯纖毛柱狀上皮與黏液層，透過「黏液纖毛電梯」捕捉並向外清除粉塵與病原。',
        clinical: '哮喘或慢性支氣管炎時，平滑肌痙攣與黏液過度分泌會引發喘鳴與呼吸困難。',
      },
      {
        id: 'lung_parenchyma',
        nameZh: '肺實質與肋膜',
        nameEn: 'Lung Lobes & Pleura',
        position: [-1.75, 0.3, 0.45],
        role: '海綿狀彈性換氣器官（右肺三葉、左肺二葉以容納心切跡）。',
        mechanism: '外包雙層肋膜並含少量潤滑液，使肺能緊貼胸壁無摩擦地隨呼吸擴張回縮。',
        clinical: '空氣進入肋膜腔會造成氣胸，導致肺葉塌陷喪失換氣能力。',
      },
      {
        id: 'diaphragm',
        nameZh: '橫膈膜',
        nameEn: 'Thoracic Diaphragm',
        position: [-0.95, -1.25, 0.25],
        role: '分隔胸腔與腹腔的穹頂狀骨骼肌，貢獻約 70% 平靜吸氣動力。',
        mechanism: '受膈神經支配，收縮時穹頂變平下沉，擴大胸腔縱徑產生負壓吸氣。',
        clinical: '膈神經受到刺激會引起不自主陣發收縮，即日常生活中常見的「打嗝」。',
      },
      {
        id: 'alveoli_micro',
        nameZh: '肺泡囊與微血管網（微觀放大）',
        nameEn: 'Alveolar Sac & Capillary Net',
        position: [2.05, 0.35, 0.35],
        role: '氣體交換的終端微觀戰場，總展開面積約達一座網球場大小。',
        mechanism: '依據分壓梯度進行被動擴散：O₂ 進入紅血球形成氧合血紅素，CO₂ 釋出至肺泡腔；第二型細胞分泌界面活性劑防止塌陷。',
        clinical: '肺水腫或肺纖維化會增厚呼吸膜，嚴重阻礙氧氣擴散導致低血氧症。',
      },
    ],
  },

  {
    id: 'stomach',
    catalogNo: 'ATL-03',
    systemZh: '消化系統',
    systemEn: 'Digestive System',
    titleZh: '胃部蠕動波與酸酶消化',
    titleEn: 'Gastric Motility & Acid Digestion',
    subtitle: '三層平滑肌攪拌波、胃底腺分泌鹽酸與幽門括約肌控速排空',
    accentHex: '#df8c52',
    scaleNote: '巨觀 J 型剖面 ＋ 胃黏膜皺襞機制',
    tags: ['蠕動波', '胃酸分泌', '胃蛋白酶', '幽門括約肌'],
    summary:
      '胃透過縱走、環走與斜走三層平滑肌進行立體攪拌，同時由壁細胞分泌 pH 1.5–2 的強酸殺菌並活化胃蛋白酶，將食物研磨為食糜，再由幽門精準分批排入十二指腸。',
    defaultCamera: { pos: [0.3, 0.4, 6.8], target: [0.1, -0.1, 0] },
    presets: [
      { id: 'fasting', label: '空腹靜息', values: { motility: 0.45, acidLevel: 0.35 }, note: '僅維持基礎胃酸分泌與輕微移行性運動複合波清除殘渣。' },
      { id: 'meal', label: '餐後消化高峰', values: { motility: 1.25, acidLevel: 1.1 }, note: '胃泌素大量釋放，每分鐘約 3 次強烈蠕動波混合食團與胃液。' },
      { id: 'reflux', label: '胃酸過度分泌', values: { motility: 1.45, acidLevel: 1.6 }, note: '高酸度伴隨劇烈收縮，若賁門括約肌鬆弛易造成逆流灼傷食道。' },
    ],
    controls: [
      { key: 'motility', label: '胃壁蠕動強度 (Motility)', unit: '×', min: 0.3, max: 1.6, step: 0.05, defaultValue: 1.0 },
      { key: 'acidLevel', label: '胃酸分泌速率 (HCl)', unit: '×', min: 0.2, max: 1.6, step: 0.05, defaultValue: 1.0 },
    ],
    computeMetrics(p) {
      const m = p.motility ?? 1.0;
      const a = p.acidLevel ?? 1.0;
      const ph = Math.max(1.1, 3.2 - a * 1.35).toFixed(1);
      const waves = (m * 3.0).toFixed(1);
      const emptyMin = Math.round(180 / Math.max(0.4, m));
      return [
        { label: '胃腔酸鹼值', value: `pH ${ph}`, unit: '', status: parseFloat(ph) < 1.5 ? 'alert' : 'normal' },
        { label: '蠕動波頻率', value: waves, unit: '次/分', status: m > 1.35 ? 'elevated' : 'normal' },
        { label: '預估排空時間', value: emptyMin, unit: '分', status: 'normal' },
      ];
    },
    steps: [
      {
        title: '賁門開啟與食團進入胃底',
        detail: '下食道括約肌（賁門）短暫舒張讓食團滑入胃腔，隨即緊閉以防強酸逆流；胃底與胃體彈性擴張容納食物。',
        phaseRange: [0.0, 0.25],
        camera: { pos: [-0.9, 1.4, 5.2], target: [-0.45, 0.95, 0] },
        focusHotspot: 'cardia',
      },
      {
        title: '壁細胞與主細胞分泌胃液',
        detail: '胃黏膜皺襞深處的壁細胞釋放鹽酸（HCl）降低 pH 並使蛋白質變性，主細胞分泌胃蛋白酶原經酸活化分解蛋白質。',
        phaseRange: [0.25, 0.52],
        camera: { pos: [-0.4, 0.1, 4.9], target: [-0.35, -0.05, 0.1] },
        focusHotspot: 'rugae',
      },
      {
        title: '三層肌群蠕動波反覆研磨',
        detail: '起搏區發出的環狀收縮波自胃體掃向胃竇，將未磨碎的大塊食團反彈回胃體重複攪拌，直到形成均勻半流質食糜。',
        phaseRange: [0.52, 0.78],
        camera: { pos: [0.4, -0.4, 5.2], target: [0.25, -0.45, 0] },
        focusHotspot: 'antrum',
      },
      {
        title: '幽門括約肌定量排入十二指腸',
        detail: '每波收縮僅讓數毫升細膩食糜通過幽門進入十二指腸，確保小腸有足夠時間以碳酸氫鈉中和胃酸並吸收養分。',
        phaseRange: [0.78, 1.0],
        camera: { pos: [1.6, -0.1, 4.8], target: [1.25, -0.25, 0] },
        focusHotspot: 'pylorus',
      },
    ],
    hotspots: [
      {
        id: 'cardia',
        nameZh: '賁門與下食道括約肌',
        nameEn: 'Cardia & Lower Esophageal Sphincter',
        position: [-0.42, 1.28, 0.15],
        role: '食道銜接胃部的單向閘門，防止強酸性胃內容物倒灌。',
        mechanism: '吞嚥反射觸發短暫舒張讓食團通過，平時維持高張力收縮密閉。',
        clinical: '括約肌張力不足會導致胃食道逆流（GERD）與胸口灼熱感。',
      },
      {
        id: 'rugae',
        nameZh: '胃黏膜皺襞與黏液屏障',
        nameEn: 'Gastric Rugae & Mucus Barrier',
        position: [-0.55, 0.05, 0.35],
        role: '內壁摺疊構造提供擴張空間，並覆蓋富含碳酸氫根的鹼性黏液層。',
        mechanism: '黏液層形成化學保護盾，使胃壁免受自身強酸與胃蛋白酶消化。',
        clinical: '幽門螺旋桿菌或長期服用非類固醇消炎藥會破壞屏障引發胃潰瘍。',
      },
      {
        id: 'antrum',
        nameZh: '胃竇研磨肌層',
        nameEn: 'Pyloric Antrum Muscularis',
        position: [0.35, -0.82, 0.32],
        role: '胃部肌壁最厚處，是機械研磨食團的主力引擎。',
        mechanism: '強烈蠕動波撞擊緊閉幽門形成逆向剪切流（回推攪拌），將食物顆粒磨至小於 2 毫米。',
        clinical: '糖尿病神經病變可能造成胃輕癱，使蠕動減弱與餐後嚴重腹脹。',
      },
      {
        id: 'pylorus',
        nameZh: '幽門括約肌與十二指腸',
        nameEn: 'Pyloric Sphincter & Duodenum',
        position: [1.32, -0.22, 0.15],
        role: '精密計量閥門，控制食糜進入小腸的速度。',
        mechanism: '十二指腸偵測到過酸或高脂時會分泌膽囊收縮素回饋抑制胃排空。',
        clinical: '嬰兒肥厚性幽門狹窄會造成噴射狀嘔吐，需手術切開肌層緩解。',
      },
    ],
  },

  {
    id: 'kidney',
    catalogNo: 'ATL-04',
    systemZh: '泌尿系統',
    systemEn: 'Urinary System',
    titleZh: '腎臟剖面與腎元濾過再吸收',
    titleEn: 'Kidney & Nephron Filtration',
    subtitle: '腎絲球高壓超濾、近曲小管養分回收與亨利氏環逆流濃縮',
    accentHex: '#c95c4e',
    scaleNote: '巨觀冠狀剖面 ＋ 放大腎元微觀單元',
    tags: ['腎絲球濾過', '腎元', '逆流倍增', '抗利尿激素'],
    summary:
      '兩顆腎臟內藏兩百萬個腎元，每天過濾約 180 公升血漿，卻透過精密的腎小管再吸收回 99% 水分與全部葡萄糖，僅將濃縮後的尿素與代謝廢物排成 1.5 公升尿液。',
    defaultCamera: { pos: [0.4, 0.4, 7.6], target: [0.4, 0.0, 0] },
    presets: [
      { id: 'hydrated', label: '水分充足', values: { gfr: 1.0, adh: 0.35 }, note: '抗利尿激素偏低，集尿管水通道減少，排出淡色稀釋尿液。' },
      { id: 'dehydrated', label: '運動缺水濃縮', values: { gfr: 0.9, adh: 1.45 }, note: 'ADH 大量釋放促使水通道蛋白開啟，強力回抽水分，尿液高度濃縮。' },
      { id: 'hypertension', label: '高血壓高濾過', values: { gfr: 1.45, adh: 0.7 }, note: '腎絲球內壓過高加速超濾，長期容易損傷濾過膜造成蛋白尿。' },
    ],
    controls: [
      { key: 'gfr', label: '腎絲球濾過壓 (GFR)', unit: '×', min: 0.5, max: 1.5, step: 0.05, defaultValue: 1.0 },
      { key: 'adh', label: '抗利尿激素 (ADH 濃縮)', unit: '×', min: 0.2, max: 1.6, step: 0.05, defaultValue: 0.8 },
    ],
    computeMetrics(p) {
      const gfr = p.gfr ?? 1.0;
      const adh = p.adh ?? 0.8;
      const gfrVal = Math.round(112 * gfr);
      const urineOut = Math.max(0.4, (2.4 - adh * 1.15) * gfr).toFixed(1);
      const osm = Math.round(220 + adh * 620);
      return [
        { label: '濾過率 eGFR', value: gfrVal, unit: 'mL/min', status: gfrVal < 65 || gfrVal > 145 ? 'alert' : 'normal' },
        { label: '日尿量推估', value: urineOut, unit: 'L/day', status: parseFloat(urineOut) < 0.6 ? 'alert' : 'normal' },
        { label: '尿液滲透壓', value: osm, unit: 'mOsm/kg', status: osm > 950 ? 'elevated' : 'normal' },
      ];
    },
    steps: [
      {
        title: '腎動脈高壓灌流進入皮質',
        detail: '含代謝廢物的血液經腎動脈分支為入球小動脈，湧入位於腎皮質的百萬組微血管球。',
        phaseRange: [0.0, 0.25],
        camera: { pos: [-1.1, 0.4, 5.4], target: [-1.1, 0.15, 0] },
        focusHotspot: 'renal_cortex',
      },
      {
        title: '腎絲球超濾作用（微觀）',
        detail: '放大視窗中，入球小動脈口徑大於出球小動脈產生濾過壓，將水分、電解質、葡萄糖與尿素擠入鮑氏囊形成原尿，血球與大蛋白則留在血管內。',
        phaseRange: [0.25, 0.52],
        camera: { pos: [2.1, 0.85, 3.7], target: [1.85, 0.65, 0] },
        focusHotspot: 'glomerulus',
      },
      {
        title: '亨利氏環與腎小管選擇性再吸收',
        detail: '原尿沿曲折腎小管下行，幾乎 100% 葡萄糖與胺基酸被主動泵回周圍微血管，亨利氏環利用逆流倍增在髓質建立滲透壓梯度。',
        phaseRange: [0.52, 0.78],
        camera: { pos: [2.2, -0.45, 3.9], target: [1.95, -0.45, 0] },
        focusHotspot: 'henle_loop',
      },
      {
        title: '集尿管濃縮並匯入腎盂輸尿管',
        detail: '集尿管依體內 ADH 濃度微調水分回收，最終形成的尿液滴入腎盞、腎盂並經輸尿管送往膀胱。',
        phaseRange: [0.78, 1.0],
        camera: { pos: [-0.4, -0.5, 6.2], target: [-0.6, -0.35, 0] },
        focusHotspot: 'renal_pelvis',
      },
    ],
    hotspots: [
      {
        id: 'renal_cortex',
        nameZh: '腎皮質與腎錐體',
        nameEn: 'Renal Cortex & Pyramids',
        position: [-1.75, 0.55, 0.25],
        role: '外層皮質容納腎絲球，內層錐體狀髓質密集排列亨利氏環與集尿管。',
        mechanism: '皮質到髓質深部形成漸增的高滲環境，是人體能排出濃縮尿液的結構基礎。',
        clinical: '長期慢性腎臟病會使皮質變薄萎縮，喪失過濾與造血素分泌功能。',
      },
      {
        id: 'renal_pelvis',
        nameZh: '腎盂與輸尿管',
        nameEn: 'Renal Pelvis & Ureter',
        position: [-0.68, -0.62, 0.18],
        role: '漏斗狀集尿腔室，匯集各腎盞尿液並以蠕動送往膀胱。',
        mechanism: '平滑肌節律性蠕動確保即使在平躺時尿液仍能穩定單向輸送。',
        clinical: '草酸鈣等礦物質過飽和析出會形成腎結石，卡在輸尿管引發劇烈絞痛。',
      },
      {
        id: 'glomerulus',
        nameZh: '腎絲球與鮑氏囊（微觀）',
        nameEn: 'Glomerulus & Bowman Capsule',
        position: [1.65, 0.85, 0.25],
        role: '精密奈米級分子濾網，由有孔內皮、基底膜與足細胞裂孔膜構成。',
        mechanism: '阻擋紅血球與白蛋白通過，同時高效濾出小分子代謝廢物與過量離子。',
        clinical: '糖尿病微血管病變或自體免疫腎炎會破壞濾網，導致蛋白尿與水腫。',
      },
      {
        id: 'henle_loop',
        nameZh: '亨利氏環與集尿管（微觀）',
        nameEn: 'Loop of Henle & Collecting Duct',
        position: [2.15, -0.58, 0.22],
        role: '負責水分、鈉離子回收與尿液最終滲透壓微調。',
        mechanism: '下降枝通透水分、上升枝主動泵出鈉氯離子，協同 ADH 調控水通道蛋白。',
        clinical: '環利尿劑（如 Furosemide）即透過抑制上升枝離子幫浦來加強排水消腫。',
      },
    ],
  },

  {
    id: 'neuron',
    catalogNo: 'ATL-05',
    systemZh: '神經系統',
    systemEn: 'Nervous System',
    titleZh: '神經元跳躍傳導與突觸傳遞',
    titleEn: 'Action Potential & Synaptic Transmission',
    subtitle: '動作電位沿髓鞘蘭氏結高速跳躍、鈣離子內流與突觸囊泡釋放',
    accentHex: '#4ecdc4',
    scaleNote: '神經元電生理 ＋ 放大化學突觸間隙',
    tags: ['動作電位', '髓鞘跳躍', '突觸囊泡', '神經傳導物質'],
    summary:
      '神經系統將外界刺激轉化為毫秒級電脈衝：電訊號沿髓鞘包裹的軸突進行高速跳躍傳導，抵達軸突終端後轉化為化學訊號，跨越突觸間隙精準啟動下一個神經元。',
    defaultCamera: { pos: [0.3, 0.6, 7.6], target: [0.25, 0.0, 0] },
    presets: [
      { id: 'baseline', label: '基礎放電', values: { fireRate: 0.85, myelination: 1.0 }, note: '健康完整髓鞘，傳導速度可達 80–120 m/s，突觸傳遞精準低延遲。' },
      { id: 'focus', label: '高頻專注激發', values: { fireRate: 1.65, myelination: 1.0 }, note: '高頻動作電位串聯發放，突觸囊泡密集融合釋放大量神經傳導物質。' },
      { id: 'demyelinated', label: '去髓鞘傳導遲緩', values: { fireRate: 0.9, myelination: 0.3 }, note: '髓鞘受損導致電訊號漏電衰減，傳導速度驟降且同步性受影響。' },
    ],
    controls: [
      { key: 'fireRate', label: '放電頻率 (Firing Freq)', unit: '×', min: 0.3, max: 1.8, step: 0.05, defaultValue: 0.95 },
      { key: 'myelination', label: '髓鞘完整度 (Myelin)', unit: '%', min: 0.25, max: 1.0, step: 0.05, defaultValue: 1.0, displayScale: 100 },
    ],
    computeMetrics(p) {
      const f = p.fireRate ?? 0.95;
      const m = p.myelination ?? 1.0;
      const vel = Math.round(12 + 98 * m * m);
      const hz = Math.round(f * 36);
      const delay = (0.45 + (1 - m) * 1.4).toFixed(2);
      return [
        { label: '軸突傳導速率', value: vel, unit: 'm/s', status: vel < 45 ? 'alert' : 'normal' },
        { label: '脈衝頻率', value: hz, unit: 'Hz', status: hz > 55 ? 'elevated' : 'normal' },
        { label: '突觸延遲', value: delay, unit: 'ms', status: parseFloat(delay) > 1.2 ? 'alert' : 'normal' },
      ];
    },
    steps: [
      {
        title: '樹突整合輸入並跨越閾值',
        detail: '多分支樹突接收上游訊號匯聚至細胞本體；當軸丘膜電位從 -70 mV 去極化至 -55 mV 閾值，即觸發「全或無」動作電位。',
        phaseRange: [0.0, 0.25],
        camera: { pos: [-2.1, 0.65, 4.9], target: [-1.85, 0.25, 0] },
        focusHotspot: 'soma',
      },
      {
        title: '髓鞘絕緣與蘭氏結跳躍傳導',
        detail: '軸突被脂溶性髓鞘分段絕緣，鈉離子通道集中在裸露的蘭氏結，讓電脈衝以節點間「跳躍」方式大幅加速並節省 ATP。',
        phaseRange: [0.25, 0.55],
        camera: { pos: [-0.1, 0.85, 5.1], target: [-0.2, 0.1, 0] },
        focusHotspot: 'myelin',
      },
      {
        title: '突觸前膜囊泡胞吐釋放（微觀）',
        detail: '放大視窗中，脈衝抵達軸突末梢打開電壓閘控鈣離子通道，Ca²⁺ 內流促使裝滿神經傳導物質的突觸囊泡與細胞膜融合釋放。',
        phaseRange: [0.55, 0.8],
        camera: { pos: [2.2, 0.45, 3.6], target: [2.05, 0.05, 0] },
        focusHotspot: 'synapse_cleft',
      },
      {
        title: '受體結合開啟離子通道與回收',
        detail: '神經傳導物質擴散越過僅 20 奈米的突觸間隙，與突觸後膜受體鎖鑰結合引發新電位，隨後被酵素分解或再攝取終止訊號。',
        phaseRange: [0.8, 1.0],
        camera: { pos: [0.3, 0.6, 7.6], target: [0.25, 0.0, 0] },
        focusHotspot: 'post_receptor',
      },
    ],
    hotspots: [
      {
        id: 'soma',
        nameZh: '細胞體與樹突',
        nameEn: 'Soma & Dendritic Arbor',
        position: [-1.95, 0.35, 0.25],
        role: '神經元的代謝中心與訊號整合器，決定是否發放動作電位。',
        mechanism: '整合數千個興奮性（EPSP）與抑制性（IPSP）突觸後電位，總和超過閾值便在軸丘引爆脈衝。',
        clinical: '退化性疾病（如阿茲海默症）會導致神經元胞體與樹突棘萎縮流失。',
      },
      {
        id: 'myelin',
        nameZh: '髓鞘與蘭氏結',
        nameEn: 'Myelin Sheath & Nodes of Ranvier',
        position: [-0.25, 0.25, 0.22],
        role: '寡突膠質細胞或許旺細胞纏繞形成的高效電纜絕緣層。',
        mechanism: '迫使去極化電流在蘭氏結間快速跳躍，使傳導速度較無髓纖維快上數十倍。',
        clinical: '多發性硬化症（MS）因免疫攻擊髓鞘造成神經傳導阻滯、視力模糊與肢體無力。',
      },
      {
        id: 'synapse_cleft',
        nameZh: '突觸囊泡與間隙（微觀）',
        nameEn: 'Synaptic Vesicles & Cleft',
        position: [1.95, 0.55, 0.22],
        role: '將電脈衝轉換為化學分子訊號的精準微型發射台。',
        mechanism: '鈣離子觸發 SNARE 蛋白複合體拉合囊泡膜，瞬間釋放乙醯膽鹼、多巴胺或麩胺酸。',
        clinical: '肉毒桿菌毒素會切斷囊泡融合蛋白，阻斷乙醯膽鹼釋放使肌肉鬆弛麻痺。',
      },
      {
        id: 'post_receptor',
        nameZh: '突觸後膜受體通道（微觀）',
        nameEn: 'Postsynaptic Ligand-Gated Receptors',
        position: [2.05, -0.58, 0.22],
        role: '感測神經傳導物質並開啟離子閘門的分子開關。',
        mechanism: '結合配體後蛋白構型改變，讓鈉或氯離子湧入，將化學訊號重新轉回電訊號。',
        clinical: '抗憂鬱劑（SSRI）透過延緩血清素再攝取，延長受體活化時間以調節情緒。',
      },
    ],
  },

  {
    id: 'muscle',
    catalogNo: 'ATL-06',
    systemZh: '骨骼肌肉系統',
    systemEn: 'Musculoskeletal System',
    titleZh: '肘關節屈伸與肌節微絲滑動',
    titleEn: 'Biceps Lever & Sarcomere Sliding',
    subtitle: '肱二頭肌收縮槓桿力學 ＋ 肌球蛋白橫橋拉動肌動蛋白微絲',
    accentHex: '#d46a4c',
    scaleNote: '巨觀關節槓桿 ＋ 放大肌節微絲滑動',
    tags: ['肌絲滑動學說', '肌節', '橫橋循環', '第三類槓桿'],
    summary:
      '每當你舉起手臂，數百萬個串聯的微觀「肌節」同步縮短：肌球蛋白頭部消耗 ATP 宛如划槳般拉動肌動蛋白向中心滑移，匯聚為牽動肌腱與骨骼的強大張力。',
    defaultCamera: { pos: [0.35, 0.45, 7.6], target: [0.35, 0.0, 0] },
    presets: [
      { id: 'light', label: '輕負重屈伸', values: { load: 0.65, cadence: 0.85 }, note: '徵召少量慢縮肌纖維，橫橋循環穩定，有氧代謝供給充足 ATP。' },
      { id: 'heavy', label: '高負重爆發力', values: { load: 1.45, cadence: 1.1 }, note: '大量運動單元同步徵召，肌腹明顯隆起縮短，ATP 消耗劇增。' },
      { id: 'fatigue', label: '疲勞張力下降', values: { load: 1.1, cadence: 0.4 }, note: '肌漿網鈣離子回收變慢與代謝產物堆積，滑動速度顯著放緩。' },
    ],
    controls: [
      { key: 'load', label: '收縮強度／負重 (Load)', unit: '×', min: 0.35, max: 1.5, step: 0.05, defaultValue: 1.0 },
      { key: 'cadence', label: '屈伸節奏 (Cadence)', unit: '×', min: 0.3, max: 1.6, step: 0.05, defaultValue: 1.0 },
    ],
    computeMetrics(p) {
      const l = p.load ?? 1.0;
      const c = p.cadence ?? 1.0;
      const forceN = Math.round(140 * l);
      const sarcomereUm = (2.4 - 0.55 * l).toFixed(2);
      const atpRate = Math.round(35 * l * c);
      return [
        { label: '肌腱張力', value: forceN, unit: 'N', status: forceN > 180 ? 'elevated' : 'normal' },
        { label: '最短肌節長度', value: sarcomereUm, unit: 'μm', status: 'normal' },
        { label: 'ATP 水解速率', value: atpRate, unit: 'μmol/s', status: atpRate > 60 ? 'elevated' : 'normal' },
      ];
    },
    steps: [
      {
        title: '鈣離子釋放揭露結合位點',
        detail: '運動神經訊號誘發肌漿網釋放 Ca²⁺，與旋轉素結合移開原肌球蛋白，暴露出細肌動蛋白微絲上的結合點。',
        phaseRange: [0.0, 0.25],
        camera: { pos: [2.1, 0.45, 3.9], target: [1.95, 0.05, 0] },
        focusHotspot: 'sarcomere_micro',
      },
      {
        title: '肌球蛋白橫橋強力划動（Power Stroke）',
        detail: '放大視窗中，粗肌球蛋白頭部咬住肌動蛋白並釋放 ADP+Pi 產生彎折力，將兩側 Z 線拉向中央 M 線使肌節縮短。',
        phaseRange: [0.25, 0.55],
        camera: { pos: [1.95, 0.25, 3.6], target: [1.95, 0.0, 0] },
        focusHotspot: 'myosin_head',
      },
      {
        title: '肱二頭肌隆起牽引橈骨屈肘',
        detail: '微觀肌節縮短疊加為巨觀肌腹膨隆，透過堅韌肌腱拉動前臂橈骨，以肘關節為支點形成高速大位移的第三類槓桿。',
        phaseRange: [0.55, 0.8],
        camera: { pos: [-1.1, 0.35, 5.8], target: [-1.1, 0.05, 0] },
        focusHotspot: 'biceps_belly',
      },
      {
        title: '新 ATP 結合解離與舒張復位',
        detail: '新的 ATP 分子結合肌球蛋白頭部使其鬆開微絲，鈣離子被泵回肌漿網，肌肉恢復原長等待下一次收縮。',
        phaseRange: [0.8, 1.0],
        camera: { pos: [0.35, 0.45, 7.6], target: [0.35, 0.0, 0] },
        focusHotspot: 'elbow_joint',
      },
    ],
    hotspots: [
      {
        id: 'biceps_belly',
        nameZh: '肱二頭肌肌腹',
        nameEn: 'Biceps Brachii Belly',
        position: [-1.25, 0.65, 0.38],
        role: '上臂前側主要屈肘肌群，由數萬條平行肌纖維束組成。',
        mechanism: '收縮時長度縮短、橫截面增厚隆起，體積近乎守恆，透過肌內膜傳遞張力。',
        clinical: '過度離心負重易造成肌纖維微撕裂（延遲性肌肉痠痛）或嚴重拉傷。',
      },
      {
        id: 'elbow_joint',
        nameZh: '肘關節與肌腱附著點',
        nameEn: 'Elbow Hinge & Radial Tendon',
        position: [-1.15, -0.78, 0.22],
        role: '樞紐關節與高抗拉膠原肌腱，將線性拉力轉換為前臂旋轉力矩。',
        mechanism: '關節軟骨與滑液大幅降低摩擦，肌腱附著點鄰近支點以換取手部快速動作。',
        clinical: '長期重複伸屈易引起肌腱炎（如網球肘或高爾夫球肘）。',
      },
      {
        id: 'sarcomere_micro',
        nameZh: '肌節與 Z 線（微觀）',
        nameEn: 'Sarcomere & Z-Discs',
        position: [2.0, 0.72, 0.22],
        role: '骨骼肌最小收縮功能單位，兩條 Z 線間呈現明暗相間橫紋。',
        mechanism: '收縮時肌絲本身長度不變，而是細肌動蛋白向中心滑入粗肌球蛋白間隙使 Z 線靠攏。',
        clinical: '遺傳性肌節蛋白突變可能引起肥厚型心肌病變或先天性肌病。',
      },
      {
        id: 'myosin_head',
        nameZh: '肌球蛋白橫橋（微觀）',
        nameEn: 'Myosin Cross-Bridges',
        position: [1.95, -0.35, 0.28],
        role: '直接將 ATP 化學能轉換為機械拉力的奈米分子馬達。',
        mechanism: '依序完成結合、彎折拉動、ATP 結合解離與水解復位四步驟循環。',
        clinical: '若細胞缺乏 ATP 橫橋將無法解離，這正是死後僵直（Rigor Mortis）的分子原因。',
      },
    ],
  },

  {
    id: 'pancreas',
    catalogNo: 'ATL-07',
    systemZh: '內分泌系統',
    systemEn: 'Endocrine System',
    titleZh: '胰島血糖感測與胰島素調節',
    titleEn: 'Pancreatic Islet & Insulin Signaling',
    subtitle: '蘭氏小島 β 細胞偵測高血糖、釋放胰島素並開啟目標細胞 GLUT4 通道',
    accentHex: '#d4a259',
    scaleNote: '巨觀胰臟切面 ＋ 放大胰島與目標細胞受體',
    tags: ['負回饋調節', '胰島素', '血糖恆定', 'GLUT4 通道'],
    summary:
      '內分泌系統透過血液傳遞化學信使維持體內恆定。餐後血糖升高時，胰臟蘭氏小島內的 β 細胞即刻分泌胰島素，宛如鑰匙般解鎖周邊細胞受體，將葡萄糖迅速引入細胞利用儲存。',
    defaultCamera: { pos: [0.35, 0.45, 7.6], target: [0.35, 0.0, 0] },
    presets: [
      { id: 'fasting', label: '空腹穩態', values: { glucose: 90, sensitivity: 1.0 }, note: '血糖平穩，僅需微量基礎胰島素，α 細胞適度分泌升糖素防低血糖。' },
      { id: 'postmeal', label: '餐後高血糖調節', values: { glucose: 165, sensitivity: 1.0 }, note: 'β 細胞強力分泌胰島素，大量開啟 GLUT4 通道使血糖於兩小時內回落。' },
      { id: 'resistance', label: '胰島素阻抗警示', values: { glucose: 215, sensitivity: 0.35 }, note: '目標細胞受體反應遲鈍，儘管胰島素分泌增加，葡萄糖仍滯留血管中。' },
    ],
    controls: [
      { key: 'glucose', label: '血液葡萄糖濃度', unit: 'mg/dL', min: 70, max: 240, step: 5, defaultValue: 145 },
      { key: 'sensitivity', label: '細胞受體敏感度', unit: '%', min: 0.25, max: 1.2, step: 0.05, defaultValue: 1.0, displayScale: 100 },
    ],
    computeMetrics(p) {
      const g = p.glucose ?? 145;
      const sens = p.sensitivity ?? 1.0;
      const insulin = Math.round(Math.max(4, (g - 65) * 0.42 * (1.35 - sens * 0.35)));
      const uptake = Math.round(Math.min(100, Math.max(12, ((g - 60) / 140) * 85 * sens)));
      return [
        { label: '血中血糖', value: g, unit: 'mg/dL', status: g > 180 ? 'alert' : g > 130 ? 'elevated' : 'normal' },
        { label: '血中胰島素', value: insulin, unit: 'μU/mL', status: insulin > 65 ? 'elevated' : 'normal' },
        { label: '細胞攝糖效率', value: uptake, unit: '%', status: uptake < 40 && g > 140 ? 'alert' : 'normal' },
      ];
    },
    steps: [
      {
        title: '餐後葡萄糖隨血流抵達胰臟',
        detail: '小腸吸收的葡萄糖湧入血液，經微血管網流經胰臟實質中散佈的百萬個蘭氏小島。',
        phaseRange: [0.0, 0.25],
        camera: { pos: [-1.2, 0.45, 5.4], target: [-1.2, 0.05, 0] },
        focusHotspot: 'pancreas_body',
      },
      {
        title: 'β 細胞感測高糖並分泌胰島素（微觀）',
        detail: '放大視窗中，葡萄糖進入 β 細胞產生 ATP 關閉鉀通道，促使囊泡釋放金色胰島素分子進入微血管。',
        phaseRange: [0.25, 0.55],
        camera: { pos: [1.85, 0.7, 3.8], target: [1.7, 0.45, 0] },
        focusHotspot: 'beta_cells',
      },
      {
        title: '胰島素鎖鑰結合目標細胞受體',
        detail: '胰島素隨血流抵達肌肉或脂肪細胞膜，精準結合酪胺酸激酶受體，在細胞內觸發連串磷酸化訊號傳遞。',
        phaseRange: [0.55, 0.8],
        camera: { pos: [2.2, -0.45, 3.7], target: [1.95, -0.48, 0] },
        focusHotspot: 'insulin_receptor',
      },
      {
        title: 'GLUT4 通道開啟完成負回饋降糖',
        detail: '訊號促使 GLUT4 運輸蛋白鑲嵌至細胞膜開啟閘門，血管內葡萄糖迅速被吸入細胞轉化為能量或肝醣，血糖回穩。',
        phaseRange: [0.8, 1.0],
        camera: { pos: [0.35, 0.45, 7.6], target: [0.35, 0.0, 0] },
        focusHotspot: 'glut4_channel',
      },
    ],
    hotspots: [
      {
        id: 'pancreas_body',
        nameZh: '胰臟本體與主胰管',
        nameEn: 'Pancreas Body & Main Duct',
        position: [-1.35, 0.12, 0.28],
        role: '兼具外分泌（消化酶）與內分泌（荷爾蒙）的雙重關鍵腺體。',
        mechanism: '約 98% 組織負責消化液分泌，其餘 2% 構成蘭氏小島直接將荷爾蒙注入血流。',
        clinical: '急性胰臟炎會因消化酶提前在腺體內活化而引起劇烈上腹痛。',
      },
      {
        id: 'beta_cells',
        nameZh: '蘭氏小島 β 細胞（微觀）',
        nameEn: 'Islet of Langerhans Beta Cells',
        position: [1.65, 0.82, 0.24],
        role: '體內唯一的胰島素製造廠，對血糖變動高度靈敏。',
        mechanism: '高血糖引發去極化與鈣離子內流，定量釋放儲存的胰島素顆粒進入毛細血管。',
        clinical: '第一型糖尿病源於自體免疫摧毀 β 細胞，導致胰島素絕對缺乏。',
      },
      {
        id: 'insulin_receptor',
        nameZh: '胰島素受體（微觀）',
        nameEn: 'Insulin Receptor Tyrosine Kinase',
        position: [1.85, -0.25, 0.24],
        role: '鑲嵌在肌肉、肝臟與脂肪細胞膜上的分子鑰匙孔。',
        mechanism: '結合胰島素後啟動 PI3K/Akt 路徑，指令細胞內囊泡將葡萄糖通道搬上表面。',
        clinical: '肥胖與慢性發炎會干擾受體下游訊號，形成第二型糖尿病的核心「胰島素阻抗」。',
      },
      {
        id: 'glut4_channel',
        nameZh: 'GLUT4 葡萄糖轉運通道（微觀）',
        nameEn: 'GLUT4 Glucose Transporter',
        position: [2.35, -0.68, 0.24],
        role: '受胰島素與運動雙重調控的專屬葡萄糖大門。',
        mechanism: '通道開啟後葡萄糖沿濃度梯度加速進入細胞，有效清除血液多餘糖分。',
        clinical: '規律肌力與有氧運動可不依賴胰島素直接促使 GLUT4 上膜，大幅改善血糖控制。',
      },
    ],
  },

  {
    id: 'immune',
    catalogNo: 'ATL-08',
    systemZh: '免疫系統',
    systemEn: 'Immune System',
    titleZh: '巨噬細胞吞噬與抗體中和防禦',
    titleEn: 'Phagocytosis & Antibody Neutralization',
    subtitle: '先天巨噬細胞偽足吞噬病原體 ＋ 後天 B 細胞釋放 Y 型抗體精準標記',
    accentHex: '#52c7a2',
    scaleNote: '先天防線 ＋ 後天體液免疫協同作戰',
    tags: ['巨噬細胞', '吞噬作用', 'Y型抗體', '抗原中和'],
    summary:
      '當病毒突破物理屏障入侵組織，先天免疫的巨噬細胞率先順化學趨化訊號伸出偽足吞噬消滅敵人，同時呈遞抗原喚醒後天免疫的漿細胞釋放專屬 Y 型抗體，包圍封鎖病毒棘蛋白。',
    defaultCamera: { pos: [0.2, 0.5, 7.2], target: [0.1, 0.0, 0] },
    presets: [
      { id: 'patrol', label: '平時巡邏警戒', values: { pathogenLoad: 0.45, antibodyBurst: 0.5 }, note: '少量入侵抗原迅速被駐留巨噬細胞吞噬清除，不引起明顯發炎。' },
      { id: 'acute', label: '急性感染全面動員', values: { pathogenLoad: 1.35, antibodyBurst: 1.4 }, note: '發炎細胞激素召喚免疫大軍，抗體高密度中和病毒並促進調理吞噬。' },
      { id: 'memory', label: '疫苗記憶快速中和', values: { pathogenLoad: 0.9, antibodyBurst: 1.8 }, note: '記憶 B 細胞瞬間爆發大量高親和力 Y 型抗體，在病毒感染細胞前即刻封鎖。' },
    ],
    controls: [
      { key: 'pathogenLoad', label: '病原體入侵負荷', unit: '×', min: 0.3, max: 1.6, step: 0.05, defaultValue: 0.95 },
      { key: 'antibodyBurst', label: '抗體分泌濃度 (IgG)', unit: '×', min: 0.3, max: 1.8, step: 0.05, defaultValue: 1.1 },
    ],
    computeMetrics(p) {
      const load = p.pathogenLoad ?? 0.95;
      const ab = p.antibodyBurst ?? 1.1;
      const clearance = Math.min(99, Math.max(28, Math.round((ab * 65 + 22) / (0.65 + load * 0.45))));
      const titer = Math.round(ab * 640);
      const cytokine = (load * 1.4 / Math.max(0.5, ab * 0.8)).toFixed(1);
      return [
        { label: '中和清除率', value: clearance, unit: '%', status: clearance < 55 ? 'alert' : 'normal' },
        { label: 'IgG 抗體效價', value: titer, unit: 'U/mL', status: titer > 900 ? 'elevated' : 'normal' },
        { label: '發炎指數', value: cytokine, unit: '×', status: parseFloat(cytokine) > 1.8 ? 'alert' : 'normal' },
      ];
    },
    steps: [
      {
        title: '病原體入侵與化學趨化警報',
        detail: '帶有棘蛋白的病毒顆粒進入組織間隙，受損細胞釋放趨化因子梯度，引導巡邏中的巨噬細胞朝病原移動。',
        phaseRange: [0.0, 0.25],
        camera: { pos: [0.8, 0.7, 5.5], target: [0.25, 0.2, 0] },
        focusHotspot: 'pathogen_virus',
      },
      {
        title: 'B 細胞分化釋放 Y 型抗體',
        detail: '活化後的漿細胞每秒可合成數千個 Y 型免疫球蛋白（IgG），精準飛向病毒並鎖死其表面棘蛋白，使其喪失入侵細胞能力。',
        phaseRange: [0.25, 0.55],
        camera: { pos: [2.1, 0.4, 4.9], target: [1.55, 0.05, 0] },
        focusHotspot: 'b_cell_antibody',
      },
      {
        title: '巨噬細胞伸出偽足進行調理吞噬',
        detail: '巨噬細胞辨識病毒表面附著的抗體尾端（調理作用），變形伸出動態偽足將病毒完整包裹成吞噬體拉入胞內。',
        phaseRange: [0.55, 0.8],
        camera: { pos: [-1.4, 0.45, 4.8], target: [-1.1, 0.0, 0] },
        focusHotspot: 'macrophage',
      },
      {
        title: '溶小體分解與抗原呈遞建立記憶',
        detail: '胞內發光溶小體與吞噬體融合釋放水解酶瓦解病毒，並將碎片呈遞於 MHC 分子上，強化長效免疫記憶。',
        phaseRange: [0.8, 1.0],
        camera: { pos: [0.2, 0.5, 7.2], target: [0.1, 0.0, 0] },
        focusHotspot: 'lysosome',
      },
    ],
    hotspots: [
      {
        id: 'macrophage',
        nameZh: '巨噬細胞與偽足',
        nameEn: 'Macrophage & Pseudopodia',
        position: [-1.35, 0.25, 0.42],
        role: '先天免疫的重裝清道夫，兼具吞噬殺菌與抗原呈遞雙重任務。',
        mechanism: '透過肌動蛋白骨架重組伸出偽足包圍病原，並釋放細胞激素協調發炎修復。',
        clinical: '過度活化可能誘發細胞激素風暴，對自身肺部與血管造成連帶損傷。',
      },
      {
        id: 'lysosome',
        nameZh: '吞噬溶小體',
        nameEn: 'Phagolysosome',
        position: [-1.12, -0.35, 0.48],
        role: '巨噬細胞內部的酸性生化分解爐。',
        mechanism: '內部含有強酸性環境、蛋白酶與活性氧（ROS），迅速瓦解病毒衣殼與細菌細胞壁。',
        clinical: '結核桿菌等特殊病原能演化出阻斷溶小體融合的策略以潛伏於細胞內。',
      },
      {
        id: 'pathogen_virus',
        nameZh: '包膜病毒與表面棘蛋白',
        nameEn: 'Enveloped Virus & Spike Antigens',
        position: [0.15, 0.25, 0.35],
        role: '入侵病原體，透過表面棘蛋白辨識宿主細胞受體進行感染。',
        mechanism: '一旦棘蛋白被抗體包覆即失去附著能力，同時暴露標記供吞噬細胞迅速清除。',
        clinical: '病毒頻繁突變改變棘蛋白構型，是引發免疫逃脫與需更新疫苗的主因。',
      },
      {
        id: 'b_cell_antibody',
        nameZh: '漿細胞與 Y 型抗體 (IgG)',
        nameEn: 'Plasma B-Cell & IgG Antibodies',
        position: [1.88, 0.15, 0.32],
        role: '後天體液免疫的核心彈藥工廠，專一性鎖定特定抗原。',
        mechanism: 'Y 型雙臂（Fab 區）精準扣住病原棘蛋白達成中和，尾端（Fc 區）召喚巨噬細胞吞噬。',
        clinical: '單株抗體療法即仿造此精密鎖鑰機制，廣泛應用於抗癌與自體免疫治療。',
      },
    ],
  },

  {
    id: 'male_repro',
    catalogNo: 'ATL-09',
    systemZh: '生殖系統',
    systemEn: 'Male Reproductive System',
    titleZh: '男性生殖構造與精子生成',
    titleEn: 'Male Anatomy & Spermatogenesis',
    subtitle: '睪丸曲細精管生精上皮、減數分化與副睪成熟游動機制',
    accentHex: '#4f94c4',
    scaleNote: '巨觀睪丸副睪剖面 ＋ 放大曲細精管生精層',
    tags: ['男性生殖', '精子生成', '曲細精管', '副睪', '睪固酮'],
    summary:
      '睪丸內綿延數百公尺的曲細精管是人體產量最驚人的細胞工廠：在濾泡刺激素（FSH）與睪固酮雙重驅動下，精原幹細胞層層分化為具頂體與鞭毛的成熟精子，再於副睪獲得泳動能力。',
    defaultCamera: { pos: [0.35, 0.4, 7.6], target: [0.35, 0.0, 0] },
    presets: [
      { id: 'normal', label: '正常生精穩態', values: { hormone: 1.0, tempC: 34.5 }, note: '陰囊維持約 34.5°C（低於體溫 2–3°C），睪固酮與 FSH 平衡，日產約 1 億隻精子。' },
      { id: 'peak', label: '高荷爾蒙驅動', values: { hormone: 1.45, tempC: 34.2 }, note: '賽托利氏細胞營養供給充沛，精子成熟分化與鞭毛活力處於高峰。' },
      { id: 'heat', label: '高溫熱壓力抑制', values: { hormone: 0.75, tempC: 37.8 }, note: '局部溫度逼近核心體溫會誘導生精細胞凋亡，顯著降低精子數量與活動力。' },
    ],
    controls: [
      { key: 'hormone', label: 'FSH／睪固酮濃度', unit: '×', min: 0.35, max: 1.5, step: 0.05, defaultValue: 1.0 },
      { key: 'tempC', label: '陰囊微環境溫度', unit: '°C', min: 33.5, max: 38.5, step: 0.1, defaultValue: 34.5 },
    ],
    computeMetrics(p) {
      const h = p.hormone ?? 1.0;
      const t = p.tempC ?? 34.5;
      const heatPenalty = t > 35.8 ? Math.max(0.22, 1 - (t - 35.8) * 0.28) : 1.0;
      const dailyM = Math.round(105 * h * heatPenalty);
      const motility = Math.min(88, Math.max(18, Math.round(64 * (0.75 + h * 0.25) * heatPenalty)));
      return [
        { label: '日生精產量', value: dailyM, unit: '百萬/日', status: dailyM < 45 ? 'alert' : 'normal' },
        { label: '前向活動力', value: motility, unit: '%', status: motility < 40 ? 'alert' : 'normal' },
        { label: '生精週期', value: 74, unit: '天', status: t > 36.5 ? 'elevated' : 'normal' },
      ];
    },
    steps: [
      {
        title: '曲細精管基底膜精原細胞增殖',
        detail: '位於曲細精管外緣的精原細胞（2n）進行有絲分裂維持幹細胞庫，並向管腔內推進成為初級精母細胞。',
        phaseRange: [0.0, 0.25],
        camera: { pos: [-1.1, 0.2, 5.5], target: [-1.15, -0.05, 0] },
        focusHotspot: 'seminiferous_tubules',
      },
      {
        title: '生精上皮減數分裂與精子形成（微觀）',
        detail: '放大視窗中，初級精母細胞歷經兩次減數分裂產生四個圓形單倍體精細胞（1n），接著在賽托利氏細胞呵護下長出鞭毛、濃縮細胞核並裝配酵素頂體。',
        phaseRange: [0.25, 0.55],
        camera: { pos: [2.05, 0.35, 3.8], target: [1.95, 0.05, 0] },
        focusHotspot: 'spermatogenesis_micro',
      },
      {
        title: '精子釋入管腔並進入副睪成熟',
        detail: '剛脫離管壁的精子尚未具備受精能力，隨液流匯入睪丸網與長達 6 公尺的捲曲副睪，停留約兩週以獲得前向游動能力並暫存。',
        phaseRange: [0.55, 0.8],
        camera: { pos: [-0.4, 0.55, 5.2], target: [-0.55, 0.25, 0] },
        focusHotspot: 'epididymis',
      },
      {
        title: '輸精管平滑肌蠕動輸送與腺液混合',
        detail: '反射觸發輸精管強勁蠕動，將成熟精子向上推送並與儲精囊及攝護腺分泌的果糖營養液、鹼性緩衝液混合形成精液。',
        phaseRange: [0.8, 1.0],
        camera: { pos: [0.35, 0.4, 7.6], target: [0.35, 0.0, 0] },
        focusHotspot: 'vas_deferens',
      },
    ],
    hotspots: [
      {
        id: 'seminiferous_tubules',
        nameZh: '睪丸小葉與曲細精管',
        nameEn: 'Testicular Lobules & Seminiferous Tubules',
        position: [-1.45, -0.15, 0.35],
        role: '精子的誕生地，單側睪丸被隔膜分為約 250 個小葉，內藏高度盤繞的微細管路。',
        mechanism: '管間的萊氏間質細胞受黃體成長素（LH）刺激合成睪固酮，與 FSH 協同推動持續生精。',
        clinical: '精索靜脈曲張會導致陰囊散熱不良、局部升溫，是男性不孕最常見的可矯正原因。',
      },
      {
        id: 'epididymis',
        nameZh: '副睪（頭、體、尾）',
        nameEn: 'Epididymis',
        position: [-0.58, 0.32, 0.3],
        role: '緊貼睪丸後上緣的新月形捲曲導管，負責精子「職前訓練」與儲存。',
        mechanism: '吸收多餘液體並分泌特定醣蛋白修飾精子膜表面，使其獲得鞭毛推進力與辨識卵子能力。',
        clinical: '細菌逆行感染可引起急性副睪炎，伴隨陰囊紅腫與劇烈疼痛。',
      },
      {
        id: 'vas_deferens',
        nameZh: '輸精管與附屬腺體出口',
        nameEn: 'Vas Deferens & Accessory Ducts',
        position: [-0.32, 1.38, 0.14],
        role: '具厚實三層平滑肌的輸送通道，將精子從副睪尾端送入骨盆腔尿道。',
        mechanism: '射精時以高速蠕動波推送精子，與儲精囊果糖及攝護腺微鹼液匯流保護精子免受酸性環境傷害。',
        clinical: '男性結紮手術即截斷綁紮輸精管以阻斷精子輸出，不影響睪固酮荷爾蒙分泌。',
      },
      {
        id: 'spermatogenesis_micro',
        nameZh: '曲細精管橫切面與精子變態（微觀）',
        nameEn: 'Seminiferous Epithelium & Spermiogenesis',
        position: [1.95, 0.15, 0.32],
        role: '呈現由外而內的生精階梯：精原細胞 → 精母細胞 → 精細胞 → 游動精子。',
        mechanism: '精子中段密集螺旋纏繞粒線體提供 ATP 驅動尾部軸絲微管擺動；頭部頂體攜帶溶解卵子透明帶的酵素。',
        clinical: '血睪屏障由賽托利氏細胞緊密連接構成，能防止自身免疫系統攻擊具全新基因組合的單倍體精子。',
      },
    ],
  },

  {
    id: 'female_repro',
    catalogNo: 'ATL-10',
    systemZh: '生殖系統',
    systemEn: 'Female Reproductive System',
    titleZh: '女性生殖週期與卵子排卵機制',
    titleEn: 'Female Cycle, Oogenesis & Ovulation',
    subtitle: '子宮內膜週期增生剝落、輸卵管傘部拾卵與卵巢濾泡排卵黃體化',
    accentHex: '#d97383',
    scaleNote: '巨觀子宮輸卵管剖面 ＋ 放大卵巢濾泡排卵',
    tags: ['女性生殖', '卵子生成', '排卵週期', '黃體', '子宮內膜'],
    summary:
      '女性生殖系統以約 28 天為週期精準協奏：下視丘與腦下垂體透過 FSH 與 LH 浪潮喚醒卵巢濾泡成熟排卵，同時雌激素與黃體素同步將子宮內膜打造為富含血管的著床溫床。',
    defaultCamera: { pos: [0.35, 0.4, 7.6], target: [0.35, 0.0, 0] },
    presets: [
      { id: 'follicular', label: '濾泡增生期 (D7)', values: { cycleDay: 7, lhSurge: 0.45 }, note: 'FSH 促使優勢濾泡成長並分泌雌激素，子宮內膜從月經後開始修復增厚。' },
      { id: 'ovulation', label: '排卵日高峰 (D14)', values: { cycleDay: 14, lhSurge: 1.5 }, note: '雌激素正回饋引爆 LH 激增，成熟格拉夫氏濾泡破裂釋出次級卵母細胞進入輸卵管！' },
      { id: 'luteal', label: '黃體分泌期 (D22)', values: { cycleDay: 22, lhSurge: 0.55 }, note: '破裂濾泡轉化為金色黃體大量分泌黃體素，子宮內膜達最厚且腺體充血等待著床。' },
    ],
    controls: [
      { key: 'cycleDay', label: '月經／排卵週期天數', unit: '天', min: 1, max: 28, step: 1, defaultValue: 14 },
      { key: 'lhSurge', label: 'LH 黃體成長素強度', unit: '×', min: 0.3, max: 1.6, step: 0.05, defaultValue: 1.2 },
    ],
    computeMetrics(p) {
      const d = p.cycleDay ?? 14;
      const lh = p.lhSurge ?? 1.2;
      let phaseName = '濾泡期';
      if (d <= 5) phaseName = '月經期';
      else if (d >= 13 && d <= 15) phaseName = '排卵窗';
      else if (d > 15) phaseName = '黃體期';

      // Endometrial thickness peaks around day 21-24 (~12mm) and sheds days 1-5 (~3mm)
      const endoMm = d <= 5
        ? (6.5 - d * 0.7).toFixed(1)
        : d <= 14
          ? (3.5 + (d - 5) * 0.65).toFixed(1)
          : (9.4 + Math.sin(((d - 14) / 14) * Math.PI) * 3.4).toFixed(1);

      const bbt = d > 14 ? '36.8' : '36.4';
      return [
        { label: '週期階段', value: phaseName, unit: '', status: phaseName === '排卵窗' ? 'elevated' : 'normal' },
        { label: '子宮內膜厚', value: endoMm, unit: 'mm', status: 'normal' },
        { label: '基礎體溫', value: bbt, unit: '°C', status: lh > 1.35 && d >= 13 && d <= 15 ? 'elevated' : 'normal' },
      ];
    },
    steps: [
      {
        title: '濾泡發育與子宮內膜增生修復',
        detail: '週期前半段 FSH 驅動卵巢原始濾泡長大並形成濾泡腔，顆粒細胞分泌雌激素促使子宮內膜血管與厚度穩步增生。',
        phaseRange: [0.0, 0.28],
        camera: { pos: [2.05, 0.4, 3.8], target: [1.95, 0.1, 0] },
        focusHotspot: 'ovarian_follicle',
      },
      {
        title: 'LH 激增觸發成熟濾泡破裂排卵（微觀）',
        detail: '第 14 天左右 LH 急劇飆升，促使成熟濾泡壁溶解破裂，包裹透明帶與放射冠的次級卵母細胞（暫停於減數分裂 II 中期）被優雅排出。',
        phaseRange: [0.28, 0.56],
        camera: { pos: [1.9, 0.25, 3.5], target: [1.95, 0.05, 0] },
        focusHotspot: 'ovarian_follicle',
      },
      {
        title: '輸卵管傘部掃拂拾卵與纖毛護送',
        detail: '輸卵管末端的指狀傘部主動貼近卵巢表面掃入卵子，管內纖毛節律擺動將卵子推向壺腹部等待受精（受精後才完成第二次減數分裂）。',
        phaseRange: [0.56, 0.78],
        camera: { pos: [-0.6, 0.85, 5.2], target: [-0.75, 0.55, 0] },
        focusHotspot: 'fallopian_tube',
      },
      {
        title: '黃體分泌黃體素維持內膜著床溫床',
        detail: '留於卵巢的濾泡壁轉化為金色黃體分泌黃體素，使子宮內膜腺體富含肝醣做好胚胎著床準備；若未受精，黃體退化將引發內膜剝落形成月經。',
        phaseRange: [0.78, 1.0],
        camera: { pos: [-1.1, 0.1, 5.4], target: [-1.15, -0.1, 0] },
        focusHotspot: 'endometrium',
      },
    ],
    hotspots: [
      {
        id: 'endometrium',
        nameZh: '子宮肌層與子宮內膜',
        nameEn: 'Myometrium & Endometrium',
        position: [-1.25, -0.12, 0.35],
        role: '孕育胚胎的強韌肌性器官，內襯隨荷爾蒙週期重塑的功能層內膜。',
        mechanism: '雌激素負責內膜增厚、黃體素促使螺旋動脈捲曲與腺體分泌營養液，未著床時血管痙攣引發規則月經剝落。',
        clinical: '子宮內膜異位症是指內膜組織異常生長於子宮腔外（如卵巢形成巧克力囊腫），引起經痛與不孕。',
      },
      {
        id: 'fallopian_tube',
        nameZh: '輸卵管與傘部',
        nameEn: 'Fallopian Tube & Fimbriae',
        position: [-0.42, 0.82, 0.22],
        role: '銜接卵巢與子宮的受精通道，外端傘部如同花瓣般捕捉剛排出的卵子。',
        mechanism: '壺腹部是精子與卵子相遇受精的典型位置；受精卵隨後邊進行卵裂邊沿纖毛水流移動 3–5 天抵達子宮。',
        clinical: '輸卵管發炎沾黏可能阻礙胚胎通行，導致受精卵在管內著床形成危險的子宮外孕。',
      },
      {
        id: 'cervix',
        nameZh: '子宮頸與黏液栓',
        nameEn: 'Cervix & Cervical Mucus',
        position: [-1.25, -1.12, 0.22],
        role: '子宮下端狹窄門戶，負責防禦病原並依週期調控精子通行。',
        mechanism: '排卵期受高雌激素影響，子宮頸黏液變得清澈稀薄呈拉絲狀以利精子游入；黃體期則轉為濃稠黏液栓封閉。',
        clinical: '定期子宮頸抹片與 HPV 疫苗接種能有效預防高危型人類乳突病毒引起的子宮頸癌變。',
      },
      {
        id: 'ovarian_follicle',
        nameZh: '卵巢濾泡發育、排卵與黃體（微觀）',
        nameEn: 'Folliculogenesis, Ovulation & Corpus Luteum',
        position: [1.95, 0.18, 0.32],
        role: '卵子成熟與女性荷爾蒙分泌中心，呈現單一週期由濾泡到黃體的完整演變。',
        mechanism: '女性出生時即儲備所有原始卵母細胞，每月挑選優勢濾泡完成排卵，並透過黃體分泌黃體素維持早期妊娠。',
        clinical: '多囊性卵巢症候群（PCOS）會因荷爾蒙失衡使濾泡停滯在未成熟階段，造成排卵稀發或月經不規則。',
      },
    ],
  },

  {
    id: 'mitosis',
    catalogNo: 'ATL-11',
    systemZh: '細胞分裂',
    systemEn: 'Cell Biology Course',
    titleZh: '細胞有絲分裂（體細胞增殖）',
    titleEn: 'Mitosis & Cytokinesis',
    subtitle: '前期凝縮紡錘體 → 中期赤道板排列 → 後期分體分離 → 末期收縮環胞質分裂',
    accentHex: '#58c796',
    scaleNote: '完整細胞週期 3D 動態演進（2n → 2 × 2n）',
    tags: ['細胞分裂', '有絲分裂', '紡錘體', '姊妹染色分體', '胞質分裂'],
    summary:
      '人體每天有數百億個體細胞透過有絲分裂完成生長與組織修復：已複製的姊妹染色分體在微管紡錘體精密拉引下均分至兩極，最終由肌動蛋白收縮環勒斷為兩個遺傳完全相同的二倍體（2n）子細胞。',
    defaultCamera: { pos: [0.0, 0.55, 7.2], target: [0.0, 0.0, 0] },
    presets: [
      { id: 'repair', label: '正常組織修復', values: { cycleSpeed: 1.0, checkpoint: 1.0 }, note: '紡錘體組裝檢查點嚴格把關，確認每條染色體雙向附著後才啟動後期分離。' },
      { id: 'embryo', label: '胚胎快速增殖', values: { cycleSpeed: 1.75, checkpoint: 1.0 }, note: '早期胚胎與腸道上皮細胞高速週期分裂，但仍維持精準染色體均分。' },
      { id: 'aneuploidy', label: '檢查點失調警示', values: { cycleSpeed: 1.6, checkpoint: 0.3 }, note: '紡錘體檢查點失效會導致染色體未對齊即搶先分離，容易產生非整倍體與癌變風險。' },
    ],
    controls: [
      { key: 'cycleSpeed', label: '分裂週期推進速率', unit: '×', min: 0.35, max: 2.0, step: 0.05, defaultValue: 1.0 },
      { key: 'checkpoint', label: '紡錘體檢查點精準度', unit: '%', min: 0.25, max: 1.0, step: 0.05, defaultValue: 1.0, displayScale: 100 },
    ],
    computeMetrics(p) {
      const sp = p.cycleSpeed ?? 1.0;
      const ck = p.checkpoint ?? 1.0;
      const fidelity = (92 + ck * 7.9).toFixed(1);
      const mins = Math.round(62 / sp);
      return [
        { label: '子細胞倍數', value: '2n → 2n', unit: '', status: ck < 0.5 ? 'alert' : 'normal' },
        { label: '均分保真度', value: fidelity, unit: '%', status: ck < 0.6 ? 'alert' : 'normal' },
        { label: 'M 期耗時', value: mins, unit: '分', status: sp > 1.5 ? 'elevated' : 'normal' },
      ];
    },
    steps: [
      {
        title: '前期 (Prophase)：染色體凝縮與核膜瓦解',
        detail: '已於 S 期完成 DNA 複製的染色質緊密纏繞為清晰 X 型姊妹染色分體；成對中心體移向兩極並放射微管形成紡錘體，核膜同步解體。',
        phaseRange: [0.0, 0.25],
        camera: { pos: [0.2, 0.55, 6.2], target: [0, 0, 0] },
        focusHotspot: 'chromosomes_mitosis',
      },
      {
        title: '中期 (Metaphase)：赤道板精準排隊檢查',
        detail: '兩極紡錘絲精準抓住每條染色體著絲點上的動粒，拔河平衡後將所有染色體整齊排列於細胞中央「赤道板」，通過檢查點放行。',
        phaseRange: [0.25, 0.5],
        camera: { pos: [0.0, 0.2, 5.5], target: [0, 0, 0] },
        focusHotspot: 'spindle_fibers',
      },
      {
        title: '後期 (Anaphase)：著絲點分裂拉向兩極',
        detail: '分離酶剪斷黏連蛋白，姊妹染色分體瞬間分家成為獨立染色體，在動粒馬達蛋白與微管解聚牽引下同步奔向細胞兩極。',
        phaseRange: [0.5, 0.75],
        camera: { pos: [0.1, 0.5, 6.6], target: [0, 0, 0] },
        focusHotspot: 'centrosomes',
      },
      {
        title: '末期與胞質分裂 (Telophase & Cytokinesis)',
        detail: '兩極染色體周圍重新組裝核膜，同時細胞赤道處由肌動蛋白與肌球蛋白組成的「收縮環」向內勒緊分裂溝，完整一分為二！',
        phaseRange: [0.75, 1.0],
        camera: { pos: [0.0, 0.55, 7.2], target: [0, 0, 0] },
        focusHotspot: 'cleavage_furrow',
      },
    ],
    hotspots: [
      {
        id: 'chromosomes_mitosis',
        nameZh: '姊妹染色分體與著絲點',
        nameEn: 'Sister Chromatids & Kinetochore',
        position: [0.0, 0.45, 0.32],
        role: '攜帶完全相同 DNA 序列的成對複本，於著絲點緊密相連。',
        mechanism: '動粒蛋白複合體作為微管掛鉤，能感測兩極張力是否對稱，避免兩份拷貝誤落同一子細胞。',
        clinical: '分離錯誤會導致子細胞染色體數目異常，是許多惡性腫瘤基因組不穩定的關鍵特徵。',
      },
      {
        id: 'centrosomes',
        nameZh: '中心體與星狀體',
        nameEn: 'Centrosomes & Astral Microtubules',
        position: [-1.75, 0.15, 0.15],
        role: '動物細胞的微管組織中心（MTOC），建立分裂兩極的幾何軸線。',
        mechanism: '內含相互垂直的一對中心粒，向四方核化出動態微管固定分裂軸並產生拉力。',
        clinical: '某些癌細胞出現過多中心體會形成多極紡錘體，造成嚴重基因失衡。',
      },
      {
        id: 'spindle_fibers',
        nameZh: '微管紡錘體',
        nameEn: 'Mitotic Spindle Apparatus',
        position: [0.95, 0.78, 0.15],
        role: '由微管蛋白動態組裝而成的奈米級染色體分選機械臂。',
        mechanism: '極間微管相互推開拉長細胞，動粒微管則在後期從端點解聚縮短把染色體拉回兩極。',
        clinical: '紫杉醇（Paclitaxel）等化療藥物即透過鎖死微管動態解聚，讓快速分裂的癌細胞停滯於中期而凋亡。',
      },
      {
        id: 'cleavage_furrow',
        nameZh: '收縮環與分裂溝',
        nameEn: 'Actin-Myosin Contractile Ring',
        position: [0.0, -1.18, 0.25],
        role: '胞質分裂的最後一刀，將一個母細胞物理切分為兩個獨立子細胞。',
        mechanism: '類似束口袋拉繩，由細胞膜內側的肌動蛋白絲與肌球蛋白 II 滑動收縮向內緊束。',
        clinical: '胞質分裂失敗會形成雙核四倍體（4n）細胞，提高後續染色體混亂的風險。',
      },
    ],
  },

  {
    id: 'meiosis',
    catalogNo: 'ATL-12',
    systemZh: '細胞分裂',
    systemEn: 'Cell Biology Course',
    titleZh: '減數分裂與生殖細胞基因重組',
    titleEn: 'Meiosis & Genetic Crossing-Over',
    subtitle: '同源染色體聯會互換（Crossing-Over）→ 兩次連續分裂產出 4 個單倍體配子',
    accentHex: '#e09b54',
    scaleNote: '配子形成遺傳核心（2n → 4 × 1n 基因重組）',
    tags: ['減數分裂', '基因互換', '同源染色體', '單倍體配子', '遺傳多樣性'],
    summary:
      '專屬於生殖細胞生成的兩段式分裂：減數分裂 I 讓父源與母源同源染色體緊密聯會並交換 DNA 片段（基因重組）後減半分配，減數分裂 II 再拆開姊妹染色分體，最終產生 4 個獨一無二的單倍體（1n）配子。',
    defaultCamera: { pos: [0.0, 0.5, 7.8], target: [0.0, 0.0, 0] },
    presets: [
      { id: 'standard', label: '標準減數分裂', values: { crossover: 1.0, accuracy: 1.0 }, note: '每對同源染色體發生穩定互換與精準分配，產出 4 個正常 1n 生殖細胞。' },
      { id: 'high_recomb', label: '高頻基因重組', values: { crossover: 1.6, accuracy: 1.0 }, note: '聯會處形成多個交叉點（Chiasmata）劇烈洗牌，大幅提升後代遺傳多樣性。' },
      { id: 'nondisjunction', label: '無分離異常警示', values: { crossover: 0.85, accuracy: 0.3 }, note: '同源染色體未能正常分開（Nondisjunction），產生多一條或少一條染色體的異常配子。' },
    ],
    controls: [
      { key: 'crossover', label: '基因互換強度 (Crossing-Over)', unit: '×', min: 0.2, max: 1.6, step: 0.05, defaultValue: 1.0 },
      { key: 'accuracy', label: '同源分離精準度', unit: '%', min: 0.25, max: 1.0, step: 0.05, defaultValue: 1.0, displayScale: 100 },
    ],
    computeMetrics(p) {
      const co = p.crossover ?? 1.0;
      const acc = p.accuracy ?? 1.0;
      const recombPct = Math.min(99, Math.round(45 + co * 32));
      const normalGametes = acc < 0.55 ? '2/4 (異常)' : '4/4 (1n)';
      return [
        { label: '倍數減半', value: '2n → 4×1n', unit: '', status: acc < 0.55 ? 'alert' : 'normal' },
        { label: '重組多樣性', value: recombPct, unit: '%', status: 'normal' },
        { label: '正常配子比', value: normalGametes, unit: '', status: acc < 0.55 ? 'alert' : 'normal' },
      ];
    },
    steps: [
      {
        title: '減數分裂 I 前期：聯會四分體與基因互換',
        detail: '父源（湛藍）與母源（珊瑚紅）同源染色體精準配對形成四分體，發光交叉點處斷裂並彼此交換 DNA 區段，誕生全新的雙色重組染色體！',
        phaseRange: [0.0, 0.28],
        camera: { pos: [0.0, 0.35, 5.4], target: [0, 0, 0] },
        focusHotspot: 'chiasma_crossover',
      },
      {
        title: '減數分裂 I 後期：同源染色體分離減半',
        detail: '紡錘體將成對的同源染色體整組拉向相反兩極（著絲點此時尚未斷開），分裂為兩個僅含一半染色體數目（1n）的次級生殖母細胞。',
        phaseRange: [0.28, 0.56],
        camera: { pos: [0.0, 0.45, 7.0], target: [0, 0, 0] },
        focusHotspot: 'homologous_pair',
      },
      {
        title: '減數分裂 II：兩個細胞同步拆開染色分體',
        detail: '不經再次 DNA 複製，兩個單倍體子細胞立即進入類似有絲分裂的第二次分裂，垂直建立新紡錘體拉開重組後的姊妹染色分體。',
        phaseRange: [0.56, 0.8],
        camera: { pos: [0.0, 0.5, 7.6], target: [0, 0, 0] },
        focusHotspot: 'meiosis_ii_spindle',
      },
      {
        title: '產出 4 個基因各異的單倍體（1n）配子',
        detail: '最終形成四個遺傳組合皆不相同的單倍體細胞（在男性成為 4 隻精子；女性則經不均等胞質分裂形成 1 顆營養飽滿的卵子與極體），確保受精後恢復 2n。',
        phaseRange: [0.8, 1.0],
        camera: { pos: [0.0, 0.5, 7.8], target: [0, 0, 0] },
        focusHotspot: 'haploid_gametes',
      },
    ],
    hotspots: [
      {
        id: 'chiasma_crossover',
        nameZh: '聯會複合體與基因互換點 (Chiasma)',
        nameEn: 'Synaptonemal Complex & Crossing-Over',
        position: [0.0, 0.25, 0.35],
        role: '同源染色體非姊妹染色分體之間進行等位基因交換的物理交叉橋樑。',
        mechanism: '藉由程式化雙股斷裂與同源重組修復，將父母雙方的基因模組重新排列組合。',
        clinical: '交叉點同時像別針般維繫同源染色體配對穩定；缺乏互換反而容易引發後續分離出錯。',
      },
      {
        id: 'homologous_pair',
        nameZh: '父源／母源同源染色體',
        nameEn: 'Paternal & Maternal Homologous Pair',
        position: [-0.95, 0.55, 0.25],
        role: '一對形態大小相同、分別承襲自父親與母親的同源染色體。',
        mechanism: '減數分裂 I 中期在赤道板隨機朝向排列（獨立分配律），單人類 23 對染色體即可產生超過 838 萬種組合。',
        clinical: '若第 21 對同源染色體於減數分裂 I 發生「無分離」，受精後將導致 21 三染色體症（唐氏症）。',
      },
      {
        id: 'meiosis_ii_spindle',
        nameZh: '減數分裂 II 紡錘體',
        nameEn: 'Meiosis II Secondary Spindles',
        position: [1.35, 0.55, 0.2],
        role: '負責在兩個次級細胞中同步執行第二次分離的微管裝置。',
        mechanism: '此時著絲點終於裂開，將已帶有互換基因片段的姊妹染色分體分配至最終四個配子。',
        clinical: '女性卵母細胞在排卵時會暫停於減數分裂 II 中期，直到精子穿透受精的那一刻才被鈣波喚醒完成分裂。',
      },
      {
        id: 'haploid_gametes',
        nameZh: '四個單倍體配子 (4 × 1n)',
        nameEn: 'Four Genetically Unique Haploid Gametes',
        position: [1.35, -0.95, 0.25],
        role: '減數分裂的最終成果：每個配子攜帶一套完整單倍體基因組（人類 n=23）。',
        mechanism: '結合精卵受精後恢復為 46 條二倍體，同時保留跨世代演化的遺傳變異潛能。',
        clinical: '男性四個細胞均等分化為精子；女性透過極體排出多餘染色體，將絕大部分細胞質與粒線體集中留給單一卵子。',
      },
    ],
  },
];

