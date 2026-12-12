import { Injectable } from '@nestjs/common';

interface CategoryData {
  label: Record<string, string>;
  value: string;
  children: {
    label: Record<string, string>;
    value: string;
  }[];
}

@Injectable()
export class CategoryCompanyFactory {
  constructor() {}

  /**
   * Returns construction-related parent categories with their children
   * Each label includes an emoji
   */
  getCategoryHierarchy(): CategoryData[] {
    return [
      {
        label: {
          en: '🏗️ Architecture',
          fr: '🏗️ Architecture',
          ar: '🏗️ هندسة معمارية',
        },
        value: 'architecture',
        children: [
          {
            label: {
              en: '🏠 Residential Architecture',
              fr: '🏠 Architecture Résidentielle',
              ar: '🏠 العمارة السكنية',
            },
            value: 'residential-architecture',
          },
          {
            label: {
              en: '🏢 Commercial Architecture',
              fr: '🏢 Architecture Commerciale',
              ar: '🏢 العمارة التجارية',
            },
            value: 'commercial-architecture',
          },
          {
            label: {
              en: '🏛️ Landscape Architecture',
              fr: '🏛️ Architecture Paysagère',
              ar: '🏛️ هندسة المناظر الطبيعية',
            },
            value: 'landscape-architecture',
          },
          {
            label: {
              en: '🏗️ Interior Design',
              fr: '🏗️ Design Intérieur',
              ar: '🏗️ التصميم الداخلي',
            },
            value: 'interior-design',
          },
        ],
      },
      {
        label: {
          en: '📋 Consulting',
          fr: '📋 Conseil',
          ar: '📋 استشارات',
        },
        value: 'consulting',
        children: [
          {
            label: {
              en: '📊 Project Management',
              fr: '📊 Gestion de Projet',
              ar: '📊 إدارة المشاريع',
            },
            value: 'project-management',
          },
          {
            label: {
              en: '💼 Construction Consulting',
              fr: '💼 Conseil en Construction',
              ar: '💼 استشارات البناء',
            },
            value: 'construction-consulting',
          },
          {
            label: {
              en: '📐 Engineering Consulting',
              fr: '📐 Conseil en Ingénierie',
              ar: '📐 الاستشارات الهندسية',
            },
            value: 'engineering-consulting',
          },
          {
            label: {
              en: '💰 Cost Estimation',
              fr: '💰 Estimation des Coûts',
              ar: '💰 تقدير التكاليف',
            },
            value: 'cost-estimation',
          },
        ],
      },
      {
        label: {
          en: '✅ Quality Control',
          fr: '✅ Contrôle Qualité',
          ar: '✅ مراقبة الجودة',
        },
        value: 'quality-control',
        children: [
          {
            label: {
              en: '🔍 Inspection Services',
              fr: "🔍 Services d'Inspection",
              ar: '🔍 خدمات التفتيش',
            },
            value: 'inspection-services',
          },
          {
            label: {
              en: '🧪 Material Testing',
              fr: '🧪 Test des Matériaux',
              ar: '🧪 اختبار المواد',
            },
            value: 'material-testing',
          },
          {
            label: {
              en: '📝 Quality Assurance',
              fr: '📝 Assurance Qualité',
              ar: '📝 ضمان الجودة',
            },
            value: 'quality-assurance',
          },
          {
            label: {
              en: '🏅 Certification & Compliance',
              fr: '🏅 Certification et Conformité',
              ar: '🏅 الشهادات والامتثال',
            },
            value: 'certification-compliance',
          },
        ],
      },
      {
        label: {
          en: '🔨 Construction Services',
          fr: '🔨 Services de Construction',
          ar: '🔨 خدمات البناء',
        },
        value: 'construction-services',
        children: [
          {
            label: {
              en: '🏗️ General Contracting',
              fr: '🏗️ Entreprise Générale',
              ar: '🏗️ المقاولات العامة',
            },
            value: 'general-contracting',
          },
          {
            label: {
              en: '🔧 Subcontracting',
              fr: '🔧 Sous-traitance',
              ar: '🔧 المقاولات من الباطن',
            },
            value: 'subcontracting',
          },
          {
            label: {
              en: '🏭 Civil Engineering',
              fr: '🏭 Génie Civil',
              ar: '🏭 الهندسة المدنية',
            },
            value: 'civil-engineering',
          },
          {
            label: {
              en: '⚡ MEP (Mechanical, Electrical, Plumbing)',
              fr: '⚡ CVC (Climatisation, Ventilation, Chauffage)',
              ar: '⚡ الأعمال الكهروميكانيكية',
            },
            value: 'mep-services',
          },
        ],
      },
      {
        label: {
          en: '🛠️ Specialized Trades',
          fr: '🛠️ Métiers Spécialisés',
          ar: '🛠️ الحرف المتخصصة',
        },
        value: 'specialized-trades',
        children: [
          {
            label: {
              en: '🧱 Masonry & Concrete',
              fr: '🧱 Maçonnerie et Béton',
              ar: '🧱 البناء والخرسانة',
            },
            value: 'masonry-concrete',
          },
          {
            label: {
              en: '🪵 Carpentry & Woodwork',
              fr: '🪵 Menuiserie et Boiserie',
              ar: '🪵 النجارة والأعمال الخشبية',
            },
            value: 'carpentry-woodwork',
          },
          {
            label: {
              en: '🎨 Painting & Finishing',
              fr: '🎨 Peinture et Finition',
              ar: '🎨 الدهان والتشطيبات',
            },
            value: 'painting-finishing',
          },
          {
            label: {
              en: '🪟 Glass & Glazing',
              fr: '🪟 Verre et Vitrage',
              ar: '🪟 الزجاج والتزجيج',
            },
            value: 'glass-glazing',
          },
        ],
      },
      {
        label: {
          en: '🚧 Safety & Environment',
          fr: '🚧 Sécurité et Environnement',
          ar: '🚧 السلامة والبيئة',
        },
        value: 'safety-environment',
        children: [
          {
            label: {
              en: '🦺 Safety Management',
              fr: '🦺 Gestion de la Sécurité',
              ar: '🦺 إدارة السلامة',
            },
            value: 'safety-management',
          },
          {
            label: {
              en: '🌱 Environmental Consulting',
              fr: '🌱 Conseil Environnemental',
              ar: '🌱 الاستشارات البيئية',
            },
            value: 'environmental-consulting',
          },
          {
            label: {
              en: '♻️ Waste Management',
              fr: '♻️ Gestion des Déchets',
              ar: '♻️ إدارة النفايات',
            },
            value: 'waste-management',
          },
        ],
      },
      {
        label: {
          en: '📦 Materials & Equipment',
          fr: '📦 Matériaux et Équipement',
          ar: '📦 المواد والمعدات',
        },
        value: 'materials-equipment',
        children: [
          {
            label: {
              en: '🏗️ Building Materials Supply',
              fr: '🏗️ Fourniture de Matériaux de Construction',
              ar: '🏗️ توريد مواد البناء',
            },
            value: 'building-materials-supply',
          },
          {
            label: {
              en: '🚜 Heavy Equipment Rental',
              fr: "🚜 Location d'Équipement Lourd",
              ar: '🚜 تأجير المعدات الثقيلة',
            },
            value: 'heavy-equipment-rental',
          },
          {
            label: {
              en: '🔩 Hardware & Tools',
              fr: '🔩 Quincaillerie et Outils',
              ar: '🔩 الأدوات والعدد',
            },
            value: 'hardware-tools',
          },
        ],
      },
      {
        label: {
          en: '📐 Surveying & Planning',
          fr: '📐 Topographie et Planification',
          ar: '📐 المساحة والتخطيط',
        },
        value: 'surveying-planning',
        children: [
          {
            label: {
              en: '🗺️ Land Surveying',
              fr: '🗺️ Arpentage',
              ar: '🗺️ مسح الأراضي',
            },
            value: 'land-surveying',
          },
          {
            label: {
              en: '📋 Urban Planning',
              fr: '📋 Urbanisme',
              ar: '📋 التخطيط العمراني',
            },
            value: 'urban-planning',
          },
          {
            label: {
              en: '🛰️ Geotechnical Services',
              fr: '🛰️ Services Géotechniques',
              ar: '🛰️ الخدمات الجيوتقنية',
            },
            value: 'geotechnical-services',
          },
        ],
      },
    ];
  }
}
