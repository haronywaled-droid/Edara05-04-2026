import ExcelJS from 'exceljs';
import fs from 'fs';
import User from '../../User/models/user.model.js';
import Company from '../../company/models/company.model.js';
import Project from '../../project/models/Project.model.js';
import Contract from '../../contract/models/contract.model.js';
import materialTransactionModel from '../../materials/models/materialTransaction.model.js';
import Procurement from '../../procurements/models/procurement.model.js';
import Panels from '../../panels/models/panelsModel.js';
import Protocol from '../../protocol/models/Protocol.model.js';
import ExtractAdvance from '../../extractAdvances/models/extractAdvance.model.js';
import IncomingLetter from '../../incomingLetter/models/incomingLetterModel.js';
import OutgoingLetter from '../../outgoingLetter/models/outgoingLetterModel.js';
import OrganizationalUnit from '../../organizationalUnit/models/organizationalUnit.model.js';
import OwnerEntity from '../../ownerEntity/models/ownerEntity.model.js';

// Model mappings
const modelMap = {
  users: User,
  companies: Company,
  projects: Project,
  contracts: Contract,
  materials: materialTransactionModel,
  procurements: Procurement,
  panels: Panels,
  protocols: Protocol,
  'extract-advances': ExtractAdvance,
  'incoming-letters': IncomingLetter,
  'outgoing-letters': OutgoingLetter,
};

// Helper to find entity by name
const findEntityIdByName = async (Model, nameField, nameValue) => {
  if (!nameValue) return null;
  const cleanValue = String(nameValue).trim();
  const entity = await Model.findOne({ 
    [nameField]: { $regex: new RegExp(`^${cleanValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }, 
    isDeleted: { $ne: true },
    deleted: { $ne: true }
  });
  return entity ? entity._id : null;
};

// Arabic field labels and metadata with enum translations
const fieldMetadata = {

  const authenticationRequestFields = {
    projectName: {
      label: 'اسم المشروع',
      required: true,
      example: 'مشروع إنشاء جسر'
    },
    itemName: {
      label: 'اسم العنصر',
      required: true,
      example: 'حديد تسليح'
    },
    approvedQuantity: {
      label: 'الكمية المصدق عليها',
      required: true,
      example: 1000
    },
    disbursedQuantity: {
      label: 'الكمية المنصرفة',
      required: false,
      example: 500
    },
    ironQuantity: {
      label: 'كمية الحديد',
      required: false,
      example: 200
    },
    createdAt: {
      label: 'تاريخ الإنشاء',
      required: false,
      example: '2024-03-14T09:00:00Z'
    }
  };

  //new models
  users: {
    fullNameArabic: { label: 'الاسم بالعربية', required: true, example: 'أحمد محمد' },
    fullNameEnglish: { label: 'الاسم بالإنجليزية', required: true, example: 'Ahmed Mohamed' },
    specialization: {
      label: 'التخصص',
      required: true,
      enum: ['CIVILIAN', 'MILITARY'],
      enumArabic: ['مدني', 'عسكري'],
      example: 'مدني'
    },
    phones: { label: 'الهواتف', required: false, example: '01234567890' },
    username: { label: 'اسم المستخدم', required: true, example: 'ahmed.mohamed' },
    password: { label: 'كلمة المرور', required: true, example: 'password123' },
    role: {
      label: 'الدور',
      required: true,
      enum: ['SUPER_ADMIN', 'USER'],
      enumArabic: ['مشرف علي', 'مستخدم'],
      example: 'مستخدم'
    },
    organizationalUnitName: { label: 'اسم الوحدة التنظيمية', required: false, example: 'وحدة المشاريع' },
  },
  companies: {
    companyCode: { label: 'كود الشركة', required: false, example: 'COMP001' },
    commercialRegister: { label: 'رقم السجل التجاري', required: false, example: '123456789' },
    securityApprovalNumber: { label: 'رقم موافقة الأمن', required: false, example: 'SEC001' },
    securityApprovalDate: { label: 'تاريخ موافقة الأمن', required: false, example: '2024-01-15' },
    fiscalYear: { label: 'العام المالي', required: false, example: '2024' },
    companyName: { label: 'اسم الشركة', required: true, example: 'شركة المقاولات المحدودة' },
    companyCategory: { label: 'فئة الشركة', required: false, example: 'مقاولات' },
    companyBrand: { label: 'العلامة التجارية', required: false, example: 'المقاولات' },
    companyActivity: { label: 'نشاط الشركة', required: false, example: 'إنشاءات' },
    ownerName: { label: 'اسم المالك', required: false, example: 'محمد أحمد' },
    ownerNID: { label: 'الرقم القومي للمالك', required: false, example: '12345678901234' },
    representativeName: { label: 'اسم المندوب', required: false, example: 'علي حسن' },
    address: { label: 'العنوان', required: false, example: 'شارع الهرم، الجيزة' },
    phones: { label: 'الهواتف', required: false, example: '01234567890' },
    fax: { label: 'الفاكس', required: false, example: '02-12345678' },
    email: { label: 'البريد الإلكتروني', required: false, example: 'info@company.com' },
    legalForm: { label: 'الشكل القانوني', required: false, example: 'شركة محدودة' },
    securityFileNumber: { label: 'رقم ملف الأمن', required: false, example: 'SEC123' },
  },
  projects: {
    name: { label: 'اسم المشروع', required: true, example: 'مشروع إنشاء مدرسة' },
    contractingParty: {
      label: 'جهة التعاقد',
      required: true,
      enum: ['CIVILIAN', 'MILITARY', 'BUDGET'],
      enumArabic: ['مدني', 'عسكري', 'ميزانية'],
      example: 'مدني'
    },
    status: {
      label: 'الحالة',
      required: false,
      enum: ['STUDY', 'ONGOING', 'FINISHED'],
      enumArabic: ['دراسة', 'جاري', 'منتهي'],
      example: 'دراسة'
    },
    code: { label: 'كود المشروع', required: true, example: 'PROJ001' },
    startDate: { label: 'تاريخ البدء', required: true, example: '2024-03-01' },
    location: { label: 'الموقع', required: true, example: 'مدينة نصر، القاهرة' },
    landArea: { label: 'مساحة الأرض', required: true, example: '5000' },
    coordinates: { label: 'الإحداثيات', required: true, example: '[{"e": 31.23, "n": 30.04}, {"e": 31.24, "n": 30.04}, {"e": 31.24, "n": 30.05}]' },
    fiscalYear: { label: 'العام المالي', required: false, example: '2024' },
    estimatedCostValue: { label: 'التكلفة التقديرية', required: false, example: '1000000' },
    ownerEntityName: { label: 'الجهة المالكة', required: false, example: 'وزارة التعليم' },
  },
  contracts: {
    contractNumber: { label: 'رقم العقد', required: true, example: 'CONT001' },
    contractName: { label: 'اسم العقد', required: true, example: 'عقد إنشاء مدرسة' },
    projectName: { label: 'اسم المشروع', required: true, example: 'مشروع إنشاء مدرسة' },
    companyName: { label: 'اسم الشركة', required: true, example: 'شركة المقاولات المحدودة' },
    contractValue: { label: 'قيمة العقد', required: true, example: '5000000' },
    contractDate: { label: 'تاريخ العقد', required: true, example: '2024-02-15' },
    startDate: { label: 'تاريخ البدء', required: true, example: '2024-03-01' },
    endDate: { label: 'تاريخ الانتهاء', required: true, example: '2025-03-01' },
    contractDuration: { label: 'مدة العقد', required: true, example: '365' },
    status: { 
      label: 'الحالة', 
      required: false, 
      enum: ['draft', 'approved', 'active', 'material_allocation_closed', 'completed', 'terminated', 'suspended'],
      enumArabic: ['مسودة', 'معتمد', 'نشط', 'مغلق لتسكين الخامات', 'مكتمل', 'منتهي', 'متوقف'],
      example: 'نشط' 
    },
    securityApprovalCode: { label: 'كود الموافقة الأمنية', required: true, example: 'SEC-123' },
    subUnit: { label: 'الوحدة الفرعية', required: false, example: 'وحدة 1' },
    consultantValue: { label: 'قيمة الاستشاري', required: false, example: '500000' },
  },
  materials: {
    transactionType: {
      label: 'نوع المعاملة',
      required: true,
      enum: ['تسكين علي الشركات', 'تحويل داخلي', 'تحويل خارجي', 'تسكين علي العقود'],
      enumArabic: ['تسكين علي الشركات', 'تحويل داخلي', 'تحويل خارجي', 'تسكين علي العقود'],
      example: 'تسكين علي الشركات'
    },
    materialType: { 
      label: 'نوع المادة', 
      required: true, 
      enum: ['حديد', 'اسمنت', 'طوب', 'سيراميك', 'خرسانة', 'اخشاب', 'صحي', 'متنوع'],
      enumArabic: ['حديد', 'اسمنت', 'طوب', 'سيراميك', 'خرسانة', 'اخشاب', 'صحي', 'متنوع'],
      example: 'اسمنت' 
    },
    quantity: { label: 'الكمية', required: true, example: '100' },
    unit: { label: 'الوحدة', required: true, example: 'طن' },
    value: { label: 'القيمة', required: true, example: '50000' },
    projectName: { label: 'اسم المشروع', required: true, example: 'مشروع إنشاء مدرسة' },
    companyName: { label: 'اسم الشركة', required: false, example: 'شركة المقاولات المحدودة' },
    
    // Conditional fields based on materialType
    diameter: { label: 'القطر', required: false, example: '12' },
    grade: { label: 'الدرجة', required: false, example: '42.5' },
    brickType: { 
      label: 'نوع الطوب', 
      required: false, 
      enum: ['أحمر', 'أسمنتي', 'رملي'],
      enumArabic: ['أحمر', 'أسمنتي', 'رملي'],
      example: 'أحمر' 
    },
    ceramicType: { 
      label: 'نوع السيراميك', 
      required: false, 
      enum: ['داخلي', 'خارجي'],
      enumArabic: ['داخلي', 'خارجي'],
      example: 'داخلي' 
    },
    concreteGrade: { label: 'رتبة الخرسانة', required: false, example: 'C25' },
    woodType: { label: 'نوع الخشب', required: false, example: 'زان' },
    sanitaryType: { label: 'نوع الصحي', required: false, example: 'خلاط' },
    miscellaneousType: { label: 'نوع المتنوع', required: false, example: 'نوع آخر' },

    // Conditional fields based on transactionType
    fromCompanyName: { label: 'من شركة', required: false, example: 'شركة النيل' },
    toCompanyName: { label: 'إلى شركة', required: false, example: 'شركة الفرات' },
    transferReason: { label: 'سبب التحويل', required: false, example: 'نقص كميات' },
    toProjectName: { label: 'إلى مشروع', required: false, example: 'مشروع مدرسة ب' },
  },
  procurements: {
    approvalCode: { label: 'كود الموافقة', required: false, example: 'APP-001' },
    procurementType: { 
      label: 'نوع التوريد', 
      required: true, 
      enum: ['حديد', 'اسمنت', 'طوب', 'سيراميك', 'خرسانة', 'اخشاب', 'صحي', 'متنوع'],
      enumArabic: ['حديد', 'اسمنت', 'طوب', 'سيراميك', 'خرسانة', 'اخشاب', 'صحي', 'متنوع'],
      example: 'حديد' 
    },
    name: { label: 'الاسم', required: true, example: 'طلب توريد حديد' },
    quantity: { label: 'الكمية', required: true, example: '50' },
    category: { label: 'الفئة', required: true, example: 'مواد بناء' },
    value: { label: 'القيمة', required: true, example: '100000' },
    companyName: { label: 'اسم الشركة', required: true, example: 'شركة المقاولات المحدودة' },
    projectName: { label: 'اسم المشروع', required: true, example: 'مشروع إنشاء مدرسة' },
    status: { 
      label: 'الحالة', 
      required: false, 
      enum: ['draft', 'submitted', 'engineer_review', 'officer_review', 'technical_office_commander_review', 'brigade_technical_office_review', 'works_department_review', 'approved', 'rejected', 'fulfilled'],
      enumArabic: ['مسودة', 'مقدم', 'مراجعة المهندس', 'مراجعة الضابط', 'مراجعة قائد المكتب الفني', 'مراجعة المكتب الفني للواء', 'مراجعة إدارة الأشغال', 'معتمد', 'مرفوض', 'تم التنفيذ'],
      example: 'مسودة' 
    },
  },
  panels: {
    projectName: { label: 'اسم المشروع', required: true, example: 'مشروع إنشاء مدرسة' },
    itemsCount: { label: 'عدد العناصر', required: true, example: '5' },
  },
  protocols: {
    projectName: { label: 'اسم المشروع', required: true, example: 'مشروع إنشاء مدرسة' },
    name: { label: 'الاسم', required: true, example: 'بروتوكول تعاون' },
    value: { label: 'القيمة', required: true, example: '2000000' },
    file: { label: 'الملف', required: true, example: '/uploads/protocols/protocol.pdf' },
  },
  'extract-advances': {
    projectName: { label: 'اسم المشروع', required: true, example: 'مشروع إنشاء مدرسة' },
    companyName: { label: 'اسم الشركة', required: true, example: 'شركة المقاولات المحدودة' },
    contractNumber: { label: 'رقم العقد', required: true, example: 'CONT001' },
    contractName: { label: 'اسم العقد', required: true, example: 'عقد إنشاء مبنى' },
    contractValue: { label: 'قيمة العقد', required: true, example: '3000000' },
    extractValue: { label: 'قيمة المستخرج', required: true, example: '150000' },
    extractType: {
      label: 'نوع المستخرج',
      required: true,
      enum: ['جاري', 'ختامي', 'اول ختامي', 'تامين نهائي', 'سلفة'],
      enumArabic: ['جاري', 'ختامي', 'اول ختامي', 'تامين نهائي', 'سلفة'],
      example: 'جاري'
    },
    committeeNumber: { label: 'رقم اللجنة', required: true, example: 'COM-1' },
    securityApprovalCode: { label: 'كود الموافقة الأمنية', required: true, example: 'SEC-123' },
    unitSub: { label: 'الوحدة الفرعية', required: true, example: 'وحدة 1' },
    previousDisbursed: { label: 'المنصرف سابقا', required: true, example: '0' },
  },
  'incoming-letters': {
    registrationNumber: { label: 'رقم القيد', required: true, example: 'INC001' },
    registrationType: {
      label: 'نوع المكاتبة',
      required: true,
      enum: ['مكتب فني', 'افراد', 'تدريب و عمليات', 'ماليات'],
      enumArabic: ['مكتب فني', 'افراد', 'تدريب و عمليات', 'ماليات'],
      example: 'مكتب فني'
    },
    subject: { label: 'الموضوع', required: false, example: 'طلب معلومات' },
  },
  'outgoing-letters': {
    registrationNumber: { label: 'رقم القيد', required: true, example: 'OUT001' },
    projectName: { label: 'اسم المشروع', required: true, example: 'مشروع إنشاء مدرسة' },
    subject: { label: 'الموضوع', required: true, example: 'إرسال تقرير' },
    filePDF: { label: 'ملف PDF', required: true, example: '/uploads/letters/letter.pdf' },
    fileWord: { label: 'ملف Word', required: true, example: '/uploads/letters/letter.docx' },
  },
};

// Model-specific instructions
const modelInstructions = {
  users: `يرجى ملء البيانات التالية للمستخدمين:
- الاسم بالعربية والإنجليزية مطلوبان
- التخصص مطلوب ويجب أن يكون إما "مدني" أو "عسكري"
- الدور مطلوب ويجب أن يكون إما "مشرف علي" أو "مستخدم"`,

  companies: `يرجى ملء بيانات الشركات:
- اسم الشركة مطلوب`,

  projects: `يرجى ملء بيانات المشاريع:
- اسم المشروع وكوده مطلوبان
- جهة التعاقد مطلوبة ويجب أن تكون إحدى: "مدني", "عسكري", "ميزانية"
- الإحداثيات مطلوبة بتنسيق مصفوفة JSON تحتوي على 3 نقاط على الأقل`,

  contracts: `يرجى ملء بيانات العقود:
- اسم المشروع واسم الشركة يجب أن يتطابقا تماماً مع المسجل في النظام
- الحالة يجب أن تكون إحدى القيم الموضحة في النموذج (نشط، مسودة، الخ)`,

  materials: `يرجى ملء بيانات معاملات الخامات:
- نوع المعاملة ونوع المادة والكمية والقيمة واسم المشروع مطلوبين
- للحديد: القطر مطلوب
- للأسمنت: الدرجة مطلوبة
- للطوب: نوع الطوب مطلوب
- للتحويل الداخلي: اسم الشركة المرسلة (من شركة)، اسم الشركة المستلمة (إلى شركة)، وسبب التحويل مطلوبين
- للتحويل الخارجي: اسم المشروع المستلم (إلى مشروع) مطلوب`,

  procurements: `يرجى ملء بيانات أوامر التوريد:
- اسم المشروع والشركة مطلوبان
- كود الموافقة اختياري (سيتم توليده تلقائياً إذا ترك فارغاً)`,

  panels: `يرجى ملء بيانات اللوحات:
- اسم المشروع مطلوب`,

  protocols: `يرجى ملء بيانات البروتوكولات:
- اسم المشروع مطلوب`,

  'extract-advances': `يرجى ملء بيانات المستخرجات:
- اسم المشروع والشركة ورقم العقد مطلوبون للربط بالبيانات الموجودة`,

  'incoming-letters': `يرجى ملء بيانات الخطابات الواردة:
- رقم القيد ونوع المكاتبة مطلوبان`,

  'outgoing-letters': `يرجى ملء بيانات الخطابات الصادرة:
- اسم المشروع مطلوب للربط بالمشروع الصحيح`,
};



export const downloadTemplate = async (req, res) => {
  try {
    const { model } = req.params;
    const Model = modelMap[model];
    const metadata = fieldMetadata[model];
    if (!Model || !metadata) {
      return res.status(400).json({ message: 'Invalid model' });
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Template');

    const fields = Object.keys(metadata).map(fieldName => ({
      name: fieldName,
      label: metadata[fieldName].label,
      required: metadata[fieldName].required,
      enum: metadata[fieldName].enum,
      enumArabic: metadata[fieldName].enumArabic,
      example: metadata[fieldName].example
    }));

    if (fields.length > 0) {
      const headers = fields.map(field => {
        let header = field.label;
        if (field.required) {
          header += ' (مطلوب)';
        } else {
          header += ' (اختياري)';
        }
        return header;
      });
      const headerRow = worksheet.addRow(headers);

      fields.forEach((field, index) => {
        const cell = headerRow.getCell(index + 1);
        if (field.required) {
          cell.font = { bold: true };
        }
      });

      const exampleRow = fields.map(field => {
        if (field.enumArabic && field.enumArabic.length > 0) {
          return field.enumArabic[0];
        }
        return field.example || '';
      });
      worksheet.addRow(exampleRow);
    }

    if (modelInstructions[model]) {
      const instructionsRow = worksheet.addRow([modelInstructions[model]]);
      instructionsRow.getCell(1).font = { italic: true, size: 10 };
      worksheet.mergeCells(`A${instructionsRow.number}:${String.fromCharCode(64 + Math.max(fields.length, 1))}${instructionsRow.number}`);
    }

    fields.forEach((field, index) => {
      worksheet.getColumn(index + 1).width = Math.max(field.label.length + 10, 25);
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename=${model}_template.xlsx`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('Template generation error:', error);
    res.status(500).json({ message: error.message });
  }
};

export const bulkImport = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const modelName = req.params.model;
    const Model = modelMap[modelName];
    if (!Model) {
      return res.status(400).json({ message: 'Invalid model' });
    }

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(req.file.path);

    const worksheet = workbook.getWorksheet(1);
    if (!worksheet) {
      return res.status(400).json({ message: 'No worksheet found' });
    }
    const metadata = fieldMetadata[modelName];

    if (!Model || !metadata) {
      return res.status(400).json({ message: 'Invalid model' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    if (!worksheet) {
      return res.status(400).json({ message: 'No worksheet found' });
    }

    const headerRow = worksheet.getRow(1);
    const arabicHeaders = [];
    headerRow.eachCell((cell) => {
      arabicHeaders.push(cell.value);
    });

    const labelToFieldMap = {};
    Object.keys(metadata).forEach(fieldName => {
      const cleanLabel = metadata[fieldName].label.replace(/\s*\([^)]*\)$/, '');
      labelToFieldMap[cleanLabel] = fieldName;
    });

    const documents = [];
    const errors = [];

    const rows = [];
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      rows.push({ row, rowNumber });
    });

    for (const { row, rowNumber } of rows) {
      const doc = {};
      const rowErrors = [];

      for (let index = 0; index < arabicHeaders.length; index++) {
        const arabicHeader = arabicHeaders[index];
        if (arabicHeader) {
          const cleanHeader = arabicHeader.replace(/\s*\([^)]*\)$/, '');
          const fieldName = labelToFieldMap[cleanHeader];

          if (fieldName) {
            const cell = row.getCell(index + 1);
            let value = cell.value;
            
            if (value === null || value === undefined || value === '') {
              value = undefined;
            } else if (typeof value === 'string') {
              value = value.trim();
              const fieldMeta = metadata[fieldName];
              if (fieldMeta && fieldMeta.enumArabic && fieldMeta.enum) {
                const arabicIndex = fieldMeta.enumArabic.indexOf(value);
                if (arabicIndex !== -1) {
                  value = fieldMeta.enum[arabicIndex];
                }
              }
              // Handle JSON for complex fields like coordinates
              if (fieldName === 'coordinates' && value.startsWith('[')) {
                try {
                  value = JSON.parse(value);
                } catch (e) {
                  rowErrors.push('تنسيق الإحداثيات غير صحيح');
                }
              }
            }
            doc[fieldName] = value;
          }
        }
      }

      // Handle Lookups (Skip lookup if importing the model itself)
      if (doc.companyName && modelName !== 'companies') {
        const companyId = await findEntityIdByName(Company, 'companyName', doc.companyName);
        if (companyId) {
          doc.company = companyId;
        } else if (metadata.companyName?.required) {
          rowErrors.push(`الشركة "${doc.companyName}" غير موجودة في النظام`);
        }
      }

      // Handle materials specific conditional requirements
      if (modelName === 'materials' && doc.transactionType === 'تحويل داخلي') {
        if (!doc.fromCompanyName) {
          rowErrors.push('الشركة المرسلة (من شركة) مطلوبة لهذا النوع من المعاملات');
        }
        if (!doc.toCompanyName) {
          rowErrors.push('الشركة المستلمة (إلى شركة) مطلوبة لهذا النوع من المعاملات');
        }
      }

      if (doc.fromCompanyName && modelName === 'materials') {
        const companyId = await findEntityIdByName(Company, 'companyName', doc.fromCompanyName);
        if (companyId) {
          doc.fromCompany = companyId;
        } else {
          rowErrors.push(`الشركة المرسلة "${doc.fromCompanyName}" غير موجودة في النظام`);
        }
      }

      if (doc.toCompanyName && modelName === 'materials') {
        const companyId = await findEntityIdByName(Company, 'companyName', doc.toCompanyName);
        if (companyId) {
          doc.toCompany = companyId;
        } else {
          rowErrors.push(`الشركة المستلمة "${doc.toCompanyName}" غير موجودة في النظام`);
        }
      }

      if (doc.projectName && modelName !== 'projects') {
        const projectId = await findEntityIdByName(Project, 'name', doc.projectName);
        if (projectId) {
          if (modelName === 'outgoing-letters') {
            doc.projectId = projectId;
          } else {
            doc.project = projectId;
          }
        } else if (metadata.projectName?.required) {
          rowErrors.push(`المشروع "${doc.projectName}" غير موجود في النظام`);
        }
      }

      if (doc.ownerEntityName && modelName === 'projects') {
        const ownerId = await findEntityIdByName(OwnerEntity, 'name', doc.ownerEntityName);
        if (ownerId) {
          doc.ownerEntity = ownerId;
        } else if (metadata.ownerEntityName?.required) {
          rowErrors.push(`الجهة المالكة "${doc.ownerEntityName}" غير موجودة في النظام`);
        }
      }

      if (doc.estimatedCostValue !== undefined && modelName === 'projects') {
        doc.estimatedCost = { value: doc.estimatedCostValue };
      }

      if (doc.contractNumber && modelName === 'extract-advances') {
        const contract = await Contract.findOne({ contractNumber: doc.contractNumber, isDeleted: { $ne: true } });
        if (contract) {
          doc.contract = contract._id;
        } else if (metadata.contractNumber?.required) {
          rowErrors.push(`العقد رقم "${doc.contractNumber}" غير موجود في النظام`);
        }
      }

      if (doc.organizationalUnitName && modelName !== 'users') {
        const unit = await OrganizationalUnit.findOne({ name: doc.organizationalUnitName });
        if (unit) {
          doc.organizationalUnit = unit._id;
        } else if (metadata.organizationalUnitName?.required) {
          rowErrors.push(`الوحدة التنظيمية "${doc.organizationalUnitName}" غير موجودة في النظام`);
        }
      }

      if (rowErrors.length > 0) {
        errors.push({ row: rowNumber, error: rowErrors.join(', ') });
        continue;
      }

      if (req.user) {
        doc.createdBy = req.user._id;
      }

      doc.isBulkImport = true;

      // Handle procurement approvalCode auto-generation if missing
      if (modelName === 'procurements' && !doc.approvalCode) {
        doc.approvalCode = `BULK-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
      }

      try {
        const instance = new Model(doc);
        const valError = instance.validateSync();
        if (valError) {
          errors.push({ row: rowNumber, error: Object.values(valError.errors).map(e => e.message).join(', ') });
        } else {
          documents.push(doc);
        }
      } catch (validationError) {
        errors.push({ row: rowNumber, error: validationError.message });
      }
    }

    if (documents.length === 0 && errors.length > 0) {
      return res.status(400).json({
        message: 'خطأ في التحقق من البيانات',
        errors,
        insertedCount: 0
      });
    }

    if (documents.length === 0) {
      return res.status(400).json({
        message: 'لا توجد بيانات صالحة في الملف',
        errors,
        insertedCount: 0
      });
    }

    let insertedCount = 0;
    try {
      const result = await Model.insertMany(documents, { ordered: false });
      insertedCount = result.length;
    } catch (insertError) {
      console.error('Insert error:', insertError);
      // In case of partial failure with insertMany {ordered: false}, result might be in error.insertedDocs
      if (insertError.insertedDocs) {
        insertedCount = insertError.insertedDocs.length;
      }
      errors.push({ error: 'بعض البيانات فشل إدراجها: ' + insertError.message });
    }

    res.status(insertedCount > 0 ? 201 : 400).json({
      message: errors.length > 0 ? 'تم الاستيراد جزئيًا' : 'تم الاستيراد بنجاح',
      insertedCount,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    console.error('Bulk import error:', error);
    if (!res.headersSent) {
      res.status(500).json({ message: error.message });
    }
  } finally {
    // Optional: clean up the uploaded file
    if (req.file && req.file.path) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error('Error deleting temp file:', err);
      });
    }
  }
};
