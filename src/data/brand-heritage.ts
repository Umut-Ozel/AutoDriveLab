import type { Brand, LocalizedText } from '@/types/vehicle';

export interface BrandMilestone {
  year: number;
  title: LocalizedText;
  description: LocalizedText;
}

export interface BrandHeritage {
  foundedYear: number;
  headquarters: LocalizedText;
  motto: LocalizedText;
  summary: LocalizedText;
  history: LocalizedText;
  milestones: BrandMilestone[];
}

const BRAND_HERITAGE_MAP: Record<string, BrandHeritage> = {
  porsche: {
    foundedYear: 1931,
    headquarters: { tr: 'Stuttgart, Almanya', en: 'Stuttgart, Germany' },
    motto: {
      tr: 'Pistten yola aktarılan hassas mekanik mühendislik.',
      en: 'Precision mechanical engineering transferred straight from the track.',
    },
    summary: {
      tr: 'Hava soğutmalı boxer mirasını modern GT3 aerodinamiği ve PDK çift kavrama teknolojisiyle zirveye taşıyan Stuttgart efsanesi.',
      en: 'The Stuttgart icon uniting boxer-engine heritage with modern GT3 aerodynamics and lightning-fast PDK dual-clutch engineering.',
    },
    history: {
      tr: 'Ferdinand Porsche tarafından 1931 yılında bir mühendislik ve tasarım bürosu olarak kurulan Porsche, 1948’de 356 ile kendi spor otomobil serüvenini başlattı. 1963’te tanıtılan 911 silueti ve arkadan motorlu mimarisi, on yıllar boyunca sürekli evrimleşerek hem Le Mans dayanıklılık yarışlarında hem de günlük kullanılabilir süper spor segmentinde referans noktası haline geldi.',
      en: 'Founded in 1931 by Ferdinand Porsche as an engineering consultancy, Porsche launched its own sports car lineage with the 356 in 1948. Introduced in 1963, the rear-engined 911 architecture evolved relentlessly over decades to become the benchmark in both Le Mans endurance racing and everyday track-capable sports cars.',
    },
    milestones: [
      {
        year: 1963,
        title: {
          tr: 'Porsche 911 ve Boxer-6 Mimarisi',
          en: 'Porsche 911 & Flat-Six Architecture',
        },
        description: {
          tr: 'Alçak ağırlık merkezi ve karakteristik mekanik dengesiyle ikonik 6 silindirli boxer düzeni seri üretime girdi.',
          en: 'The iconic flat-six layout entered production, delivering a low center of gravity and unmistakable mechanical balance.',
        },
      },
      {
        year: 1974,
        title: {
          tr: '911 Turbo (930) — Seri Üretim Turbo Devrimi',
          en: '911 Turbo (930) — Production Turbocharging',
        },
        description: {
          tr: 'Yarış teknolojisi olan egzoz gazı turboşarjını yol otomobillerinde yüksek performans standardına dönüştürdü.',
          en: 'Brought motorsport exhaust-gas turbocharging to high-performance road cars at scale.',
        },
      },
      {
        year: 1983,
        title: {
          tr: 'PDK Çift Kavramalı Şanzıman Geliştirilmesi',
          en: 'PDK Dual-Clutch Transmission Pioneer',
        },
        description: {
          tr: '956/962 yarış prototiplerinde güç kesintisiz vites geçişi sağlayan çift kavrama konseptine öncülük etti.',
          en: 'Pioneered zero-interruption dual-clutch shifting in Group C 956/962 endurance prototypes.',
        },
      },
      {
        year: 2021,
        title: {
          tr: '992 GT3 Çift Salıncaklı Ön Süspansiyon',
          en: '992 GT3 Double-Wishbone Front Axle',
        },
        description: {
          tr: '911 RSR yarış aracından doğrudan aktarılan ön aks ve kuğu boynu arka kanat ile yol otomobili aerodinamiğinde yeni eşik.',
          en: 'Transferred the 911 RSR race car’s double-wishbone front suspension and swan-neck rear wing directly to a road car.',
        },
      },
    ],
  },
  ferrari: {
    foundedYear: 1947,
    headquarters: { tr: 'Maranello, İtalya', en: 'Maranello, Italy' },
    motto: {
      tr: 'Formula 1 tutkusundan doğan İtalyan mühendislik sanatı.',
      en: 'Italian engineering artistry forged directly in Formula 1.',
    },
    summary: {
      tr: '1947’den beri her yol otomobilini Formula 1 ve dayanıklılık pistlerindeki aerodinamik ve güç aktarma birikimiyle şekillendiren Maranello markası.',
      en: 'Since 1947, Maranello has shaped every road car with aerodynamics, chassis control, and powertrain breakthroughs proven in Formula 1.',
    },
    history: {
      tr: 'Enzo Ferrari’nin Scuderia Ferrari yarış takımını finanse etmek amacıyla 1947’de 125 S ile başlattığı yol otomobili üretimi, otomotiv tarihinin en prestijli performans mirasını yarattı. V12 ve yüksek devirli V8/V6 motorlardan aktif aerodinamiğe ve elektrik destekli hibrit sistemlere kadar Ferrari, her dönemde sürücü tepkiselliğini merkeze aldı.',
      en: 'Started by Enzo Ferrari in 1947 with the 125 S to fund Scuderia Ferrari’s racing operations, Ferrari built the most storied performance legacy in automotive history. From screaming V12s to active aerodynamics and plug-in hybrid V6 powertrains, every model prioritizes instantaneous driver connection.',
    },
    milestones: [
      {
        year: 1947,
        title: {
          tr: '125 S ve Colombo V12',
          en: '125 S & the Colombo V12',
        },
        description: {
          tr: '1.5 litrelik kompakt V12 motorla ilk Ferrari doğdu ve birkaç hafta içinde Roma Grand Prix’sini kazandı.',
          en: 'The first Ferrari debuted with a compact 1.5-liter V12 and won the Rome Grand Prix within weeks.',
        },
      },
      {
        year: 1989,
        title: {
          tr: 'F1 Direksiyondan Kulakçıklı Yarı Otomatik Şanzıman',
          en: 'F1 Paddle-Shift Semi-Automatic Gearbox',
        },
        description: {
          tr: 'Formula 1’de 640 şasisinde tanıtılan kulakçıklı vites sistemi, daha sonra F355 F1 ile tüm süper spor dünyasına yayıldı.',
          en: 'Introduced paddle shifting in the 640 F1 car before bringing it to road cars with the F355 F1, transforming modern supercars.',
        },
      },
      {
        year: 2013,
        title: {
          tr: 'LaFerrari HY-KERS Hibrit Mimarisi',
          en: 'LaFerrari HY-KERS Hybrid Architecture',
        },
        description: {
          tr: 'F1 KERS enerji geri kazanımını atmosferik V12 ile birleştirerek performans hibrit çağını başlattı.',
          en: 'Fused F1 KERS energy recovery with a naturally aspirated V12, launching Ferrari’s electrified hypercar era.',
        },
      },
      {
        year: 2021,
        title: {
          tr: '120° Çift Turbo V6 + MGU-K (296 GTB)',
          en: '120° Twin-Turbo V6 + MGU-K (296 GTB)',
        },
        description: {
          tr: 'Turboları V açısının içine yerleştirerek ağırlık merkezini düşüren ve 830 BG üreten yeni nesil hibrit berlinetta.',
          en: 'Mounted twin turbos inside a 120-degree V6 valley for ultra-low center of gravity and 830 PS combined output.',
        },
      },
    ],
  },
  'bmw-m': {
    foundedYear: 1972,
    headquarters: { tr: 'Münih, Almanya', en: 'Munich, Germany' },
    motto: {
      tr: 'Sıralı 6 silindir dengesi, hafif şasi ve saf sürüş dinamiği.',
      en: 'Inline-six balance, lightweight chassis engineering, and pure driving dynamics.',
    },
    summary: {
      tr: '1972’de BMW Motorsport GmbH olarak doğan ve touring pist dominasyonunu ikonik M3/M4 CSL serisine dönüştüren performans bölümü.',
      en: 'Born in 1972 as BMW Motorsport GmbH, turning touring-car dominance into the benchmark M3 and M4 CSL lineage.',
    },
    history: {
      tr: 'BMW Motorsport GmbH, 1972 yılında fabrika yarış programlarını tek çatı altında toplamak için kuruldu. 3.0 CSL "Batmobile" ile Avrupa Touring Şampiyonası’na damga vuran ekip, 1986’da E30 M3 ile homologasyon özel serisini efsanevi bir yol otomobili sınıfına dönüştürdü. Bugün karbon fiber (CFRP) hafifletme ve S58 çift turbo motorlarla pist odaklı mühendisliğini sürdürüyor.',
      en: 'Established in 1972 to consolidate BMW’s factory racing programs, BMW Motorsport GmbH dominated European touring cars with the 3.0 CSL before creating the road-going sports sedan/coupe template with the 1986 E30 M3. Today, extensive CFRP weight reduction and twin-turbo inline-sixes define the M division.',
    },
    milestones: [
      {
        year: 1972,
        title: {
          tr: '3.0 CSL — Hafifletilmiş Homologasyon Efsanesi',
          en: '3.0 CSL — Lightweight Homologation Icon',
        },
        description: {
          tr: 'Alüminyum paneller ve rüzgar tüneli aerodinamiğiyle "Coupe Sport Leichtbau" (CSL) felsefesini başlattı.',
          en: 'Established the "Coupe Sport Leichtbau" (CSL) philosophy with aluminum panels and wind-tunnel aerodynamics.',
        },
      },
      {
        year: 1986,
        title: {
          tr: 'E30 M3 — Touring Şampiyonu Yol Otomobili',
          en: 'E30 M3 — Touring Champion for the Road',
        },
        description: {
          tr: 'Yüksek devirli dört silindirli S14 motoru ve genişletilmiş iz açıklığıyla tarihin en başarılı touring yarış otomobili oldu.',
          en: 'Became the most successful touring car in motorsport history with its high-revving S14 engine and widened track.',
        },
      },
      {
        year: 2003,
        title: {
          tr: 'E46 M3 CSL ve Karbon Tavan Teknolojisi',
          en: 'E46 M3 CSL & Carbon Roof Engineering',
        },
        description: {
          tr: 'Seri üretimde karbon fiber tavan (CFRP) ve karbon emme manifoldu kullanarak ağırlık merkezini aşağı çekti.',
          en: 'Introduced a series-production CFRP roof and carbon airbox to slash mass and lower the center of gravity.',
        },
      },
      {
        year: 2022,
        title: {
          tr: 'G82 M4 CSL — Nürburgring 7:18.137 Rekoru',
          en: 'G82 M4 CSL — 7:18.137 Nürburgring Benchmark',
        },
        description: {
          tr: '100 kg ağırlık tasarrufu ve 550 BG S58 motoruyla seri üretim BMW modelleri arasında Nürburgring rekorunu kırdı.',
          en: 'Cut 100 kg and tuned the S58 inline-six to 550 PS to set the fastest Nürburgring lap ever by a production BMW.',
        },
      },
    ],
  },
  'mercedes-amg': {
    foundedYear: 1967,
    headquarters: { tr: 'Affalterbach, Almanya', en: 'Affalterbach, Germany' },
    motto: {
      tr: 'Bir Adam, Bir Motor — Affalterbach’tan el yapımı V8 gücü.',
      en: 'One Man, One Engine — handcrafted V8 power from Affalterbach.',
    },
    summary: {
      tr: '1967’de iki eski Mercedes mühendisinin kurduğu ve bugün el yapımı Biturbo V8’ler ile 4MATIC+ aktif şasi teknolojisine liderlik eden performans markası.',
      en: 'Founded in 1967 by two former Mercedes engineers, now leading with handcrafted Biturbo V8s and variable 4MATIC+ chassis control.',
    },
    history: {
      tr: 'Hans Werner Aufrecht ve Erhard Melcher tarafından 1967’de kurulan AMG, 1971 Spa 24 Saat yarışında 300 SEL 6.8 "Red Pig" ile sınıf zaferi kazanarak dünya çapında tanındı. Affalterbach’taki "One Man, One Engine" felsefesiyle her motoru tek bir teknisyenin elinden çıkaran marka, bugün aktif viraj dengeleme ve GT mühendisliğiyle grand tourer ile süper spor arasındaki sınırı birleştiriyor.',
      en: 'Founded in 1967 by Hans Werner Aufrecht and Erhard Melcher, AMG shot to global fame at the 1971 Spa 24 Hours with the 300 SEL 6.8 "Red Pig". Built around Affalterbach’s "One Man, One Engine" craft, Mercedes-AMG now fuses brute V8 torque with active roll stabilization and rear-axle steering.',
    },
    milestones: [
      {
        year: 1971,
        title: {
          tr: '300 SEL 6.8 "Red Pig" — Spa 24 Saat Zaferi',
          en: '300 SEL 6.8 "Red Pig" — Spa 24 Hours Triumph',
        },
        description: {
          tr: 'Lüks bir sedan şasisini yarış pistinde podyuma taşıyarak AMG’nin yüksek hacimli performans imzasını attı.',
          en: 'Took a heavy luxury saloon to a class victory and second overall at Spa, cementing AMG’s reputation.',
        },
      },
      {
        year: 2006,
        title: {
          tr: 'M156 — AMG’nin İlk Bağımsız Geliştirdiği V8',
          en: 'M156 — AMG’s First Clean-Sheet V8',
        },
        description: {
          tr: '6.2 litrelik atmosferik V8 mimarisi, yüksek devir karakteri ve özgün akustik imzasıyla modern AMG çağını açtı.',
          en: 'The bespoke 6.2-liter naturally aspirated V8 ushered in the modern Affalterbach era with motorsport-grade internals.',
        },
      },
      {
        year: 2014,
        title: {
          tr: 'M178 "Hot-V" 4.0L Biturbo V8 & AMG GT',
          en: 'M178 "Hot-V" 4.0L Biturbo V8 & AMG GT',
        },
        description: {
          tr: 'İki turboşarjı V silindir bloğunun içine yerleştirerek kompakt yerleşim ve ultra hızlı tepki sağladı.',
          en: 'Nested twin turbochargers inside the V bank for compact packaging and razor-sharp throttle response.',
        },
      },
      {
        year: 2023,
        title: {
          tr: 'Yeni Nesil AMG GT 63 — 4MATIC+ & Active Ride Control',
          en: 'Next-Gen AMG GT 63 — 4MATIC+ & Active Ride Control',
        },
        description: {
          tr: 'Hidrolik aktif yalpa stabilizasyonu ve tamamen değişken dört çeker sistemiyle hem pist hem grand touring dengesi kurdu.',
          en: 'Paired hydraulic active roll stabilization with fully variable AWD for relentless traction and grand touring poise.',
        },
      },
    ],
  },
  'audi-sport': {
    foundedYear: 1983,
    headquarters: { tr: 'Neckarsulm, Almanya', en: 'Neckarsulm, Germany' },
    motto: {
      tr: 'Quattro tutuş mirası ve 800V elektrikli performans mimarisi.',
      en: 'Quattro traction heritage meets 800V electric performance architecture.',
    },
    summary: {
      tr: 'Ralli dünyasını değiştiren quattro dört çeker devrimini Le Mans prototiplerinden 800V elektrikli RS e-tron GT’ye taşıyan Neckarsulm mühendisliği.',
      en: 'Neckarsulm engineering carrying the rally-changing quattro AWD revolution from Le Mans prototypes to the 800V RS e-tron GT.',
    },
    history: {
      tr: '1983 yılında quattro GmbH adıyla kurulan Audi Sport, 1980’de tanıtılan quattro sürekli dört tekerlekten çekiş teknolojisinin ralli ve pistteki zaferlerini seri üretim RS modellerine taşıdı. 1994 RS2 Avant ile yüksek performanslı station wagon sınıfını yaratan marka, günümüzde 800V mimarili ve 2 ileri şanzımanlı elektrikli RS e-tron GT ile sıfır emisyonlu gran turismo mühendisliğine öncülük ediyor.',
      en: 'Founded in 1983 as quattro GmbH, Audi Sport translated the rally-dominating quattro all-wheel-drive revolution into road-going RS models. After inventing the super-wagon genre with the 1994 RS2 Avant, Audi Sport now leads zero-emission grand touring with the 800V, two-speed RS e-tron GT.',
    },
    milestones: [
      {
        year: 1980,
        title: {
          tr: 'Audi quattro — Sürekli Dört Çeker Devrimi',
          en: 'Audi quattro — Permanent AWD Revolution',
        },
        description: {
          tr: 'Dünya Ralli Şampiyonası kurallarını kalıcı olarak değiştiren ilk seri üretim performans dört çeker sistemi.',
          en: 'Permanently reshaped World Rally Championship engineering and road-car all-weather traction.',
        },
      },
      {
        year: 1994,
        title: {
          tr: 'RS2 Avant — RS Serisinin Doğuşu',
          en: 'RS2 Avant — Birth of the RS Lineage',
        },
        description: {
          tr: 'Beş silindirli turbo motoru ve süper spor frenleriyle ilk RS rozetli model olarak tarihe geçti.',
          en: 'Debuted the RS badge with a five-cylinder turbo powertrain and supercar-rivaling acceleration.',
        },
      },
      {
        year: 2006,
        title: {
          tr: 'Le Mans Prototip Mühendisliği & R8',
          en: 'Le Mans Prototype Pedigree & R8',
        },
        description: {
          tr: 'Alüminyum Space Frame (ASF) şasi ve orta motorlu V10 mimarisini Le Mans’tan doğrudan yola aktardı.',
          en: 'Transferred Audi Space Frame (ASF) aluminum construction and Le Mans endurance tech into the mid-engine R8.',
        },
      },
      {
        year: 2021,
        title: {
          tr: 'RS e-tron GT — 800V & 2 İleri Elektrikli Aktarma',
          en: 'RS e-tron GT — 800V & 2-Speed Electric Drive',
        },
        description: {
          tr: 'Arka aksta 2 ileri şanzıman ve elektrikli quattro tork yönlendirme ile ilk tam elektrikli RS amiral gemisi.',
          en: 'Combined an 800V battery system, two-speed rear gearbox, and electric quattro torque vectoring in the first electric RS flagship.',
        },
      },
    ],
  },
  'nissan-nismo': {
    foundedYear: 1984,
    headquarters: { tr: 'Yokohama, Japonya', en: 'Yokohama, Japan' },
    motto: {
      tr: 'Takumi ustalığı, telemetri odaklı AWD ve "Godzilla" mirası.',
      en: 'Takumi craftsmanship, telemetry-driven AWD, and the "Godzilla" legacy.',
    },
    summary: {
      tr: '1984’te kurulan Nissan Motorsport (NISMO), ATTESA E-TS dört çeker mühendisliği ve el yapımı VR38DETT motorlarla süper spor düzenine meydan okuyor.',
      en: 'Founded in 1984, Nissan Motorsport (NISMO) challenges supercar orthodoxy with ATTESA E-TS traction and hand-built VR38DETT engines.',
    },
    history: {
      tr: 'Nissan Motorsport International (NISMO), 1984 yılında Japonya’nın en köklü fabrika yarış departmanlarının birleşmesiyle kuruldu. 1989 Skyline GT-R (R32) ile pistlerde yenilmezlik serisi yakalayan marka, 2007’de R35 GT-R ile transaks çift kavrama şanzıman ve ileri tork dağıtımını birleştirerek çok daha pahalı süper sporları Nürburgring’de geride bıraktı. Her GT-R motoru Yokohama’da tek bir "Takumi" ustası tarafından elde toplanır.',
      en: 'Formed in 1984 by merging Nissan’s factory racing divisions, NISMO forged an unbeaten touring-car streak with the 1989 R32 Skyline GT-R. With the 2007 R35 GT-R, Nissan paired an independent rear transaxle with predictive AWD to humble far costlier exotics—every engine still hand-assembled by a single Takumi master in Yokohama.',
    },
    milestones: [
      {
        year: 1989,
        title: {
          tr: 'Skyline GT-R (R32) & ATTESA E-TS',
          en: 'Skyline GT-R (R32) & ATTESA E-TS',
        },
        description: {
          tr: 'Elektronik tork dağıtımlı AWD ve RB26DETT sıralı 6 çift turbo motorla "Godzilla" lakabını kazandı.',
          en: 'Earned the "Godzilla" nickname with electronically controlled ATTESA E-TS AWD and the twin-turbo RB26DETT.',
        },
      },
      {
        year: 2007,
        title: {
          tr: 'R35 GT-R — Bağımsız Arka Transaks Mimarisi',
          en: 'R35 GT-R — Independent Rear Transaxle',
        },
        description: {
          tr: 'Çift kavramalı GR6 şanzımanı arka aksa taşıyarak kusursuz ağırlık dağılımı ve amansız kalkış performansı sundu.',
          en: 'Relocated the GR6 dual-clutch transmission to the rear axle for optimal weight balance and blistering launch traction.',
        },
      },
      {
        year: 2013,
        title: {
          tr: 'GT-R NISMO — GT3 Turboları ve 7:08 Nürburgring',
          en: 'GT-R NISMO — GT3 Turbos & 7:08 Nürburgring',
        },
        description: {
          tr: 'FIA GT3 yarış turboları, karbon aerodinamik paket ve gövde rijitliği artırımıyla pist referansı oluşturdu.',
          en: 'Adopted FIA GT3-spec turbochargers, bonded chassis stiffening, and carbon aero to clock a 7:08 Nürburgring lap.',
        },
      },
      {
        year: 2024,
        title: {
          tr: 'Ön Sınırlı Kaydırmalı Diferansiyel & Karbon Seramik',
          en: 'Front Mechanical LSD & Carbon-Ceramic Brakes',
        },
        description: {
          tr: 'Ön aksa eklenen mekanik LSD ve 410 mm karbon seramik disklerle R35 platformunun en keskin viraj çıkışına ulaştı.',
          en: 'Added a front mechanical limited-slip differential and 410 mm carbon-ceramic rotors for the sharpest R35 apex exit.',
        },
      },
    ],
  },
  volkswagen: {
    foundedYear: 1937,
    headquarters: { tr: 'Wolfsburg, Almanya', en: 'Wolfsburg, Germany' },
    motto: {
      tr: 'Hot-hatch sınıfının mucidi, DSG hızı ve 4MOTION tork yönlendirme.',
      en: 'Inventor of the hot hatch, DSG precision, and 4MOTION torque vectoring.',
    },
    summary: {
      tr: '1976 Golf GTI ile erişilebilir performans sınıfını yaratan ve bugün Golf R ile dört mevsim kompakt mühendisliğe yön veren Wolfsburg markası.',
      en: 'The Wolfsburg marque that invented the hot-hatch genre with the 1976 Golf GTI and leads all-weather compact performance with the Golf R.',
    },
    history: {
      tr: '1937 yılında kurulan Volkswagen, 1976’da ilk nesil Golf GTI’ı tanıtarak günlük kullanılabilir kompakt spor otomobil (hot-hatch) kültürünü başlattı. 2002’de Volkswagen R departmanının temellerini atan Golf R32 ve 2003’te seri üretimde devrim yaratan DSG çift kavramalı şanzıman, markanın performans mühendisliğini şekillendirdi. Bugün Golf R Mk8.5, EA888 evo4 motoru ve arka aks tork yönlendirmesiyle sınıfının referans noktasıdır.',
      en: 'Founded in 1937, Volkswagen sparked the hot-hatch movement in 1976 with the original Golf GTI. The 2002 Golf R32 launched the R performance lineage and pioneered the dual-clutch DSG gearbox in series production in 2003. Today, the Golf R Mk8.5 carries that engineering legacy forward with the EA888 evo4 turbo four and rear-axle torque vectoring.',
    },
    milestones: [
      {
        year: 1976,
        title: {
          tr: 'Golf Mk1 GTI — Hot-Hatch Sınıfının Doğuşu',
          en: 'Golf Mk1 GTI — Birth of the Hot Hatch',
        },
        description: {
          tr: 'Hafif gövde, yakıt enjeksiyonlu motor ve keskin şasi ayarıyla spor otomobil performansını kompakt sınıfa taşıdı.',
          en: 'Brought genuine sports-car pace to a practical hatchback with fuel injection and taut chassis tuning.',
        },
      },
      {
        year: 2002,
        title: {
          tr: 'Golf Mk4 R32 & Volkswagen R Departmanı',
          en: 'Golf Mk4 R32 & Volkswagen R Division',
        },
        description: {
          tr: '3.2 litrelik VR6 motor, 4MOTION dört çeker ve ilk seri üretim DSG şanzımanla R serisinin temelini attı.',
          en: 'Combined a 3.2L VR6, 4MOTION AWD, and the world’s first production dual-clutch DSG gearbox.',
        },
      },
      {
        year: 2013,
        title: {
          tr: 'WRC Polo R — 4 Yıl Üst Üste Dünya Ralli Şampiyonluğu',
          en: 'Polo R WRC — Four Consecutive WRC Titles',
        },
        description: {
          tr: '2013–2016 arasında WRC’yi domine ederek dört çeker ve turbo şasi mühendisliğini zirveye taşıdı.',
          en: 'Dominated the World Rally Championship from 2013 to 2016, advancing Volkswagen’s AWD and turbo calibration.',
        },
      },
      {
        year: 2024,
        title: {
          tr: 'Golf R Mk8.5 — 333 BG & R-Performance Tork Yönlendirme',
          en: 'Golf R Mk8.5 — 333 PS & R-Performance Torque Vectoring',
        },
        description: {
          tr: 'Arka tekerlekler arasında %100’e kadar değişken tork dağıtan diferansiyel ve 333 BG çıkışla en güçlü seri üretim Golf.',
          en: 'The most powerful production Golf ever, pairing 333 PS with active rear-axle torque vectoring.',
        },
      },
    ],
  },
  'aston-martin': {
    foundedYear: 1913,
    headquarters: { tr: 'Gaydon, Birleşik Krallık', en: 'Gaydon, United Kingdom' },
    motto: {
      tr: 'İngiliz grand touring zarafeti ve el yapımı V8/V12 gücü.',
      en: 'British grand touring craftsmanship paired with handcrafted V8/V12 power.',
    },
    summary: {
      tr: '1913’ten bu yana Le Mans zaferlerini, alüminyum şasi mühendisliğini ve ikonik DB grand tourer çizgisini bir araya getiren İngiliz performans markası.',
      en: 'Since 1913, uniting Le Mans endurance pedigree, bonded aluminum chassis engineering, and the iconic DB grand tourer lineage.',
    },
    history: {
      tr: 'Lionel Martin ve Robert Bamford tarafından 1913 yılında Londra’da kurulan Aston Martin, adını Aston Hill tırmanma yarışlarındaki başarısından aldı. 1959’da DBR1 ile Le Mans 24 Saat zaferi kazanan ve 1963 DB5 ile küresel bir ikona dönüşen marka, yapıştırılmış alüminyum şasi teknolojisi ve el işçiliği kokpitleriyle öne çıktı. Yeni nesil DB12 ile Aston Martin, klasik grand tourer kavramını 680 beygirlik "Super Tourer" seviyesine taşıdı.',
      en: 'Founded in London in 1913 by Lionel Martin and Robert Bamford, Aston Martin earned its name at the Aston Hill Climb and cemented motorsport immortality by winning the 1959 24 Hours of Le Mans with the DBR1. Renowned for bonded aluminum architectures and hand-trimmed cabins, the marque evolved its legendary DB lineage into the 680 HP DB12 Super Tourer.',
    },
    milestones: [
      {
        year: 1959,
        title: {
          tr: 'DBR1 — Le Mans 24 Saat Genel Klasman Zaferi',
          en: 'DBR1 — 24 Hours of Le Mans Overall Victory',
        },
        description: {
          tr: 'Carroll Shelby ve Roy Salvadori ile Le Mans’ta 1-2 zaferi kazanarak Dünya Spor Otomobil Şampiyonu oldu.',
          en: 'Claimed a 1-2 victory at Le Mans with Carroll Shelby and Roy Salvadori to clinch the World Sportscar Championship.',
        },
      },
      {
        year: 1963,
        title: {
          tr: 'DB5 — Grand Tourer Tasarım İkonu',
          en: 'DB5 — The Definitive Grand Tourer Icon',
        },
        description: {
          tr: '4.0 litrelik tamamen alüminyum sıralı 6 motoru ve Superleggera gövdesiyle İngiliz GT mimarisini ölümsüzleştirdi.',
          en: 'Immortalized British grand touring with its 4.0L all-aluminum inline-six and Superleggera coachwork.',
        },
      },
      {
        year: 2003,
        title: {
          tr: 'VH Alüminyum Şasi & DB9',
          en: 'VH Bonded Aluminum Architecture & DB9',
        },
        description: {
          tr: 'Havacılık sınıfı yapıştırılmış alüminyum şasi ve arka transaks düzeniyle %50:50 ağırlık dengesi sağladı.',
          en: 'Introduced aerospace-grade bonded aluminum construction and a rear transaxle for near-50:50 balance.',
        },
      },
      {
        year: 2023,
        title: {
          tr: 'DB12 — 680 BG Super Tourer & Elektronik Diferansiyel',
          en: 'DB12 — 680 PS Super Tourer & E-Diff',
        },
        description: {
          tr: 'DB serisinde ilk kez elektronik arka diferansiyel (E-Diff), karbon tahrik mili ve 680 BG çift turbo V8’i birleştirdi.',
          en: 'Introduced the first E-Diff on a DB model alongside a carbon propshaft and a 680 PS hand-built twin-turbo V8.',
        },
      },
    ],
  },
};

/**
 * Returns rich TR/EN engineering heritage for a known brand,
 * or a graceful fallback for any newly added brand in Supabase.
 */
export function getBrandHeritage(brand: Brand): BrandHeritage {
  const known = BRAND_HERITAGE_MAP[brand.slug];
  if (known) {
    return known;
  }

  return {
    foundedYear: 1950,
    headquarters: brand.country,
    motto: {
      tr: `${brand.name} performans ve mühendislik mirası.`,
      en: `${brand.name} performance and engineering heritage.`,
    },
    summary: {
      tr: `${brand.name}, yüksek performanslı spor otomobil mühendisliği ve karakteristik sürüş dinamikleriyle öne çıkan üreticidir.`,
      en: `${brand.name} stands for high-performance automotive engineering and distinctive driving dynamics.`,
    },
    history: {
      tr: `${brand.name} için detaylı tarihçe ve dönüm noktaları arşive eklenmektedir. Aşağıda bu markaya ait katalog araçlarını ve teknik telemetrilerini inceleyebilirsiniz.`,
      en: `Detailed heritage archives and engineering milestones for ${brand.name} are being curated. Explore the catalog vehicles and technical telemetry for this manufacturer below.`,
    },
    milestones: [],
  };
}
