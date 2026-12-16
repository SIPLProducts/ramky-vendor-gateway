import {
  VendorFormData,
  OrganizationDetails,
  AddressDetails,
  ContactDetails,
  StatutoryDetails,
  BankDetails,
  FinancialDetails,
  InfrastructureDetails,
  QHSEDetails,
  EMPTY_INTERNATIONAL_DATA,
} from '@/types/vendor';

export const EMPTY_DOMESTIC_SLICES = {
  organization: { buyerCompanyId: '', legalName: '', tradeName: '', industryType: '', organizationType: '', ownershipType: '', productCategories: [], productCategoriesOther: '', state: '', materialGroupVendor: [], vendorCategory: [], vendorLocation: [], identificationSource: [] } as OrganizationDetails,
  address: { registeredAddress: '', registeredAddressLine2: '', registeredAddressLine3: '', registeredAddressLine4: '', registeredCity: '', registeredState: '', registeredPincode: '', registeredPhone: '', registeredFax: '', registeredWebsite: '', registeredEmail: '', registeredContact1: '', registeredContact2: '', registeredEmail2: '', sameAsRegistered: true, manufacturingAddress: '', manufacturingAddressLine2: '', manufacturingAddressLine3: '', manufacturingAddressLine4: '', manufacturingCity: '', manufacturingState: '', manufacturingPincode: '', manufacturingPhone: '', manufacturingFax: '', manufacturingEmail: '', branchName: '', branchAddress: '', branchAddressLine2: '', branchAddressLine3: '', branchAddressLine4: '', branchCity: '', branchState: '', branchPincode: '', branchCountry: 'India', branchWebsite: '', branchEmail: '', branchContactName: '', branchContactDesignation: '', branchContactEmail: '', branchContactPhone: '', branchContactFax: '' } as AddressDetails,
  contact: { ceoName: '', ceoDesignation: '', ceoPhone: '', ceoEmail: '', ceoPhone2: '', ceoEmail2: '', marketingName: '', marketingDesignation: '', marketingPhone: '', marketingEmail: '', productionName: '', productionDesignation: '', productionPhone: '', productionEmail: '', customerServiceName: '', customerServiceDesignation: '', customerServicePhone: '', customerServiceEmail: '' } as ContactDetails,
  statutory: { firmRegistrationNo: '', pan: '', panHolderName: null, panStatus: null, panAadhaarLinked: null, panComprehensiveVerifiedAt: null, pfNumber: '', esiNumber: '', isGstRegistered: true, gstin: '', gstDeclarationReason: '', gstSelfDeclarationFile: null, gstConstitutionOfBusiness: '', gstPrincipalPlaceOfBusiness: '', gstAdditionalPlaces: [], gstRegistrationDate: '', gstStatus: '', gstTaxpayerType: '', gstBusinessNature: [], gstJurisdictionCentre: '', gstJurisdictionState: '', isMsmeRegistered: false, msmeNumber: '', msmeCategory: '', msmeDeclarationReason: '', msmeSelfDeclarationFile: null, labourPermitNo: '', iecNo: '', swiftIbanCode: '', entityType: '', memberships: [], enlistments: [], certifications: [], operationalNetwork: '', gstCertificateFile: null, panCardFile: null, msmeCertificateFile: null, iecCertificateFile: null, swiftIbanProofFile: null } as StatutoryDetails,
  bank: { bankName: '', branchName: '', accountNumber: '', confirmAccountNumber: '', accountType: 'current' as const, accountTypeOther: '', ifscCode: '', micrCode: '', bankAddress: '', cancelledChequeFile: null } as BankDetails,
  financial: { turnoverYear1: '', turnoverYear2: '', turnoverYear3: '', majorCustomer1: '', majorCustomer2: '', majorCustomer3: '', authorizedDistributorName: '', authorizedDistributorAddress: '', dealershipCertificateFile: null, financialDocsFile: null } as FinancialDetails,
  infrastructure: { rawMaterialsUsed: '', machineryAvailability: '', equipmentAvailability: '', powerSupply: '', waterSupply: '', dgCapacity: '', productionCapacity: '', storeCapacity: '', supplyCapacity: '', manpower: '', inspectionTesting: '', nearestRailway: '', nearestBusStation: '', nearestAirport: '', nearestPort: '', productTypes: [], productTypesOther: '', productionFacilities: [], leadTimeRequired: '' } as InfrastructureDetails,
  qhse: { qualityIssues: '', healthIssues: '', environmentalIssues: '', safetyIssues: '' } as QHSEDetails,
};

export const initialFormData: VendorFormData = {
  vendorType: 'domestic',
  ...EMPTY_DOMESTIC_SLICES,
  international: EMPTY_INTERNATIONAL_DATA,
  declaration: { selfDeclared: false, termsAccepted: false },
};
