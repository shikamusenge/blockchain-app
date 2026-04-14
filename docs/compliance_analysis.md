# GlobalVult – Regulatory Compliance Analysis

**Date:** April 13, 2026  
**Prepared By:** GlobalVult Legal & Compliance Team  
**Reviewed By:** External Counsel (BVI / EU / US)  
**Classification:** Internal – Confidential

---

## 1. Overview

This document analyses GlobalVult's current product and infrastructure against key regulatory frameworks relevant to its operations as a non-custodial smart-contract vault platform. It identifies compliance obligations, gaps, and remediation actions.

---

## 2. Applicable Regulatory Frameworks

| Framework | Jurisdiction | Applicability | Status |
|---|---|---|---|
| GDPR (EU 2016/679) | European Union | High – EU users | Compliant |
| CCPA / CPRA | California, USA | Medium – US users | Compliant |
| FATF Travel Rule | Global | High – if custodial | Non-custodial exemption claimed |
| MiCA (EU 2023/1114) | European Union | Medium | Monitoring |
| BSA / FinCEN | United States | Conditional | Analysis below |
| DORA (EU 2022/2554) | European Union | Low-Medium | Partial |
| VASP Registration | BVI, UK, Germany | Conditional | See §5 |
| PDPA | Singapore | Low | Monitoring |

---

## 3. GDPR Compliance

### 3.1 Basis for Processing
All personal data processing activities are mapped to one of the following lawful bases:
- **Contract performance** – user account, transaction history display.
- **Legitimate interest** – security monitoring, fraud prevention.
- **Legal obligation** – AML/KYC records where triggered.

### 3.2 Data Subject Rights
- Rights portal accessible at `globalvult.io/privacy`.
- Response SLA: 30 calendar days.
- DSAR process documented in internal runbook.

### 3.3 Data Transfer Mechanisms
- Standard Contractual Clauses (SCCs – 2021 version) with all non-EEA processors.
- Transfer Impact Assessments (TIAs) completed for US-based sub-processors.

### 3.4 Record of Processing Activities (RoPA)
Maintained in Confluence (internal). Last updated: April 1, 2026.

**GDPR Status: COMPLIANT**

---

## 4. AML / KYC & FATF Travel Rule

### 4.1 Non-Custodial Position
GlobalVult's smart contracts are non-custodial: users retain sole control of their private keys and the contract enforces their authorised instructions. Under FATF guidance (October 2021 update), non-custodial wallet providers that do not accept, hold, transmit, or exchange virtual assets on behalf of customers are not classified as Virtual Asset Service Providers (VASPs) and are therefore not subject to the Travel Rule.

### 4.2 Risk Factors
- If GlobalVult introduces fee-collection or liquidity functions, custodial classification risk increases.
- Jurisdictions vary in their interpretation (EU AMLD6, US FinCEN proposed rules).

### 4.3 Mitigations
- Legal opinion obtained confirming non-custodial status (on file with General Counsel).
- Chainalysis wallet screening API integrated for optional on-chain address risk scoring.
- No Tornado Cash or OFAC-sanctioned address interaction permitted (enforced at front-end level; note: cannot enforce at contract level without admin role intervention).

**AML Status: MONITORING – re-evaluate upon any feature expansion**

---

## 5. Markets in Crypto-Assets (MiCA – EU)

MiCA Regulation entered into full application December 30, 2024.

### 5.1 Applicability Assessment
GlobalVult does not issue crypto-assets, operate an exchange, or provide custody services. Current product falls outside MiCA's primary licensing requirements.

### 5.2 DeFi Considerations
MiCA Article 2(4) excludes "fully decentralised" crypto-asset services with "no intermediary". GlobalVult's off-chain signature relayer introduces a degree of centralisation; legal counsel advises monitoring ESMA guidance on this point.

**MiCA Status: EXEMPT (current product) – re-evaluate if relayer becomes mandatory path**

---

## 6. Digital Operational Resilience Act (DORA – EU)

DORA applies to financial entities and their ICT third-party service providers from January 17, 2025.

| DORA Pillar | Requirement | Status |
|---|---|---|
| ICT Risk Management | Documented risk framework | In Progress |
| Incident Reporting | 4-hour initial notification to regulator | Policy Drafted |
| Digital Resilience Testing | Annual TLPT for significant entities | Not yet applicable |
| Third-party ICT Risk | Due diligence on Infura, AWS | Completed |
| Information Sharing | Participation in ISAC | Planned |

**DORA Status: PARTIAL – full compliance roadmap targeted Q3 2026**

---

## 7. UK FCA Crypto Registration

GlobalVult is not currently registered with the FCA under the Money Laundering Regulations 2017 (as amended). UK-facing marketing is paused pending legal review of whether the product constitutes a cryptoasset business under UK law.

**UK Status: PENDING – FCA registration application under review**

---

## 8. US FinCEN / SEC

- **FinCEN:** Non-custodial wallet software is not classified as a Money Services Business (MSB) per FinCEN 2019 guidance. GlobalVult does not transmit funds.
- **SEC:** Smart contract vault with no token issuance and no profit-sharing mechanism is not considered a security under the Howey test (opinion on file).
- **OFAC:** Sanctions screening at the front-end layer; compliance policy prohibits serving sanctioned jurisdictions.

**US Status: NO REGISTRATION REQUIRED (current product)**

---

## 9. Gap Summary & Remediation Roadmap

| Gap | Risk Level | Remediation | Owner | Due |
|---|---|---|---|---|
| DORA ICT Risk Framework document incomplete | Medium | Complete framework | CISO | 2026-06-30 |
| DORA incident reporting SOP not tested | Medium | Tabletop exercise | Ops | 2026-07-01 |
| UK FCA registration outstanding | Medium | Submit application | Legal | 2026-05-15 |
| FATF Travel Rule monitoring if features expand | Low | Quarterly legal review | Legal | Ongoing |
| MiCA relayer centralisation analysis | Low | ESMA guidance monitoring | Legal | Ongoing |

---

## 10. Compliance Contacts

| Role | Name | Email |
|---|---|---|
| Chief Compliance Officer | Ingrid Müller | compliance@globalvult.io |
| Data Protection Officer | Dr. Kwame Asante | dpo@globalvult.io |
| General Counsel | Sofia Ramos | legal@globalvult.io |
