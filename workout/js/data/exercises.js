/* 動作庫。kind：w 重量×次數｜b 自體重量次數（可加重）｜t 計時（秒）｜c 有氧（分鐘/距離）
 * 第 4 欄：別名（機台上的英文名、其他叫法），搜尋時也會比對 */
window.EXERCISE_CATS = ['胸', '背', '肩', '腿', '臀', '手臂', '核心', '有氧', '其他'];
window.EXERCISE_LIB = [
  // 胸
  ['槓鈴臥推', '胸', 'w', 'Bench Press'], ['啞鈴臥推', '胸', 'w', 'Dumbbell Press'], ['上斜槓鈴臥推', '胸', 'w', 'Incline Bench'], ['上斜啞鈴臥推', '胸', 'w', 'Incline Dumbbell'],
  ['下斜臥推', '胸', 'w', 'Decline Bench'], ['史密斯臥推', '胸', 'w', 'Smith'], ['坐姿機械胸推', '胸', 'w', 'Chest Press|胸推機'], ['上斜機械胸推', '胸', 'w', 'Incline Press'],
  ['蝴蝶機夾胸', '胸', 'w', 'Pec Fly|Pec Deck 夾胸機'], ['繩索夾胸', '胸', 'w', 'Cable Crossover|Cable Fly'], ['啞鈴飛鳥', '胸', 'w', 'Dumbbell Fly'], ['伏地挺身', '胸', 'b', 'Push-up'],
  ['雙槓撐體', '胸', 'b', 'Dip'], ['輔助撐體', '胸', 'w', 'Assist Dip|Assisted 輔助機'],
  // 背
  ['引體向上', '背', 'b', 'Pull-up|Chin-up'], ['輔助引體向上', '背', 'w', 'Assist Chin|Assisted Pull-up 輔助機'], ['滑輪下拉', '背', 'w', 'Lat Pulldown|高拉'], ['窄握滑輪下拉', '背', 'w', 'Close Grip Pulldown'],
  ['坐姿划船', '背', 'w', 'Seated Cable Row|低拉'], ['機械划船', '背', 'w', 'Row|Seated Row 胸靠划船 坐姿划船機'], ['高位划船機', '背', 'w', 'High Row'], ['機械拉背', '背', 'w', 'Pullover'],
  ['槓鈴划船', '背', 'w', 'Barbell Row'], ['單臂啞鈴划船', '背', 'w', 'Dumbbell Row'], ['T 槓划船', '背', 'w', 'T-Bar Row'], ['直臂下拉', '背', 'w', 'Straight Arm Pulldown'],
  ['硬舉', '背', 'w', 'Deadlift'], ['背部伸展', '背', 'b', 'Roman Chair|Hyperextension 羅馬椅'], ['機械背伸展', '背', 'w', 'Back Extension|Lower Back'],
  // 肩
  ['槓鈴肩推', '肩', 'w', 'Overhead Press'], ['啞鈴肩推', '肩', 'w', 'Dumbbell Shoulder Press'], ['機械肩推', '肩', 'w', 'Shoulder Press'], ['啞鈴側平舉', '肩', 'w', 'Lateral Raise'],
  ['繩索側平舉', '肩', 'w', 'Cable Lateral Raise'], ['機械側平舉', '肩', 'w', 'Lateral Raise Machine'], ['前平舉', '肩', 'w', 'Front Raise'], ['反向飛鳥', '肩', 'w', 'Reverse Fly'],
  ['反向蝴蝶機', '肩', 'w', 'Rear Delt|Reverse Fly'], ['臉拉', '肩', 'w', 'Face Pull'], ['聳肩', '肩', 'w', 'Shrug'],
  // 腿
  ['槓鈴深蹲', '腿', 'w', 'Squat'], ['高腳杯深蹲', '腿', 'w', 'Goblet Squat'], ['史密斯深蹲', '腿', 'w', 'Smith Squat'], ['腿推機', '腿', 'w', 'Leg Press'],
  ['哈克深蹲', '腿', 'w', 'Hack Squat'], ['保加利亞分腿蹲', '腿', 'w', 'Bulgarian Split Squat'], ['弓箭步', '腿', 'w', 'Lunge'], ['腿伸展', '腿', 'w', 'Leg Extension|大腿伸展'],
  ['坐姿腿彎舉', '腿', 'w', 'Seated Leg Curl'], ['俯臥腿彎舉', '腿', 'w', 'Prone Leg Curl|Lying Leg Curl'], ['羅馬尼亞硬舉', '腿', 'w', 'RDL|Romanian Deadlift'],
  ['小腿上提', '腿', 'w', 'Standing Calf Raise'], ['坐姿小腿上提', '腿', 'w', 'Seated Calf'], ['徒手深蹲', '腿', 'b', 'Bodyweight Squat'],
  // 臀
  ['槓鈴臀推', '臀', 'w', 'Hip Thrust'], ['機械臀推', '臀', 'w', 'Glute Drive|Hip Thrust Machine'], ['臀橋', '臀', 'b', 'Glute Bridge'], ['髖外展機', '臀', 'w', 'Hip Abduction|Abductor 外展'],
  ['髖內收機', '臀', 'w', 'Hip Adduction|Adductor 內收'], ['繩索後踢', '臀', 'w', 'Cable Kickback'], ['機械後踢', '臀', 'w', 'Glute Kickback|Multi Hip Rear Kick'], ['登階', '臀', 'w', 'Step-up'],
  // 手臂
  ['槓鈴彎舉', '手臂', 'w', 'Barbell Curl'], ['啞鈴彎舉', '手臂', 'w', 'Dumbbell Curl'], ['錘式彎舉', '手臂', 'w', 'Hammer Curl'], ['牧師椅彎舉', '手臂', 'w', 'Preacher Curl'],
  ['機械二頭彎舉', '手臂', 'w', 'Arm Curl|Biceps Curl'], ['繩索彎舉', '手臂', 'w', 'Cable Curl'], ['繩索三頭下壓', '手臂', 'w', 'Triceps Pushdown'], ['過頭三頭伸展', '手臂', 'w', 'Overhead Triceps Extension'],
  ['仰臥三頭伸展', '手臂', 'w', 'Skull Crusher'], ['機械三頭伸展', '手臂', 'w', 'Triceps Extension'], ['窄握臥推', '手臂', 'w', 'Close Grip Bench'], ['板凳撐體', '手臂', 'b', 'Bench Dip'],
  ['坐姿三頭撐體機', '手臂', 'w', 'Triceps Press|Seated Dip'],
  // 核心
  ['棒式', '核心', 't', 'Plank'], ['側棒式', '核心', 't', 'Side Plank'], ['捲腹', '核心', 'b', 'Crunch'], ['機械捲腹', '核心', 'w', 'Abdominal|Ab Crunch 腹部機'],
  ['斜板仰臥起坐', '核心', 'b', 'Decline Sit-up|仰臥起坐板'], ['懸吊舉腿', '核心', 'b', 'Hanging Leg Raise|舉腿架'], ['健腹輪', '核心', 'b', 'Ab Wheel'], ['俄羅斯轉體', '核心', 'b', 'Russian Twist'],
  ['轉體機', '核心', 'w', 'Rotary Torso|Torso Rotation'], ['死蟲', '核心', 'b', 'Dead Bug'], ['繩索捲腹', '核心', 'w', 'Cable Crunch'], ['農夫走路', '核心', 'w', "Farmer's Walk"],
  // 有氧
  ['跑步機', '有氧', 'c', 'Treadmill'], ['飛輪', '有氧', 'c', 'Spin Bike|腳踏車'], ['臥式腳踏車', '有氧', 'c', 'Recumbent Bike'], ['滑步機', '有氧', 'c', 'Elliptical|Cross Trainer 交叉訓練機'],
  ['划船機', '有氧', 'c', 'Rower|Rowing'], ['樓梯機', '有氧', 'c', 'Stair Climber|StairMaster 登山機'], ['戶外跑步', '有氧', 'c', 'Run'], ['游泳', '有氧', 'c', 'Swim'],
  ['跳繩', '有氧', 'c', 'Jump Rope'], ['快走', '有氧', 'c', 'Walk'],
].map(([n, c, k, a]) => ({ n, c, k, a: a || '' }));
