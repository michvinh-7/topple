# Topple grader on SciFact

- Date: 2026-12-05 20:24 UTC
- Model (edge grading): claude-sonnet-5-5
- Sample: 339 of 339 pairs from the dev split, seed 0
- Claims file SHA-256: 86f0435d08fdb65d1aa41d1472684f57e6e71930626497bdf4d7a9ec1a632217
- Spend (USD): $1.6853 (metered this run; cached items cost nothing)
- Tool version: topple_pipeline 0.1.0 (eval format 1)
- Measures grading only: each abstract is given to the grader directly, with no reference lookup.
- Labels: SUPPORT = supported, CONTRADICT = contradicted, a cited abstract with no evidence = cant_verify. SciFact has no "partly" label, so a "partly" verdict is always a four-way miss.
- SciFact is public and dates from 2020, so the model may have seen it in training.
- Source: SciFact (Wadden et al., 2020), https://github.com/allenai/scifact

## Edges (claim to cited abstract)

339 items: 339 evaluated, 0 errored

- Edge accuracy: 246/339 = 72.6%
- False-Supported rate: 2/201 = 1.0% (labelled not supported but graded supported / all labelled not supported)
- Of the scored edges, grading unavailable: 0; DOI not resolvable: 0; abstract lookup unavailable: 0 (scored as cant_verify, which is what a user would see; grading and lookup failures are not cached, so a rerun retries them)

### Supported or needs review

The same verdicts read two ways: "supported" passes a citation; every other verdict flags it for a look.

- Two-way accuracy: 286/339 = 84.4%
- Not fully supported, and flagged: 199/201 = 99.0%
- Graded supported, and labelled supported: 87/89 = 97.8%
- Labelled supported, but flagged anyway: 51/138 = 37.0%
- Baseline, flagging everything: 201/339 = 59.3% (two-way accuracy with no grading at all)

### Confusion matrix (rows = label, columns = predicted)

| label \ predicted | supported | partly | contradicted | cant_verify |
|---|---|---|---|---|
| supported | 87 | 40 | 5 | 6 |
| partly | 0 | 0 | 0 | 0 |
| contradicted | 1 | 7 | 59 | 4 |
| cant_verify | 1 | 20 | 9 | 100 |

### Failures

- `scifact claim 3, abstract 14717500` label supported, predicted cant_verify: 1,000 genomes project enables mapping of genetic sequence variation consisting of rare variants with larger penetrance e
- `scifact claim 56, abstract 4709641` label supported, predicted partly: APOE4 expression in iPSC-derived neurons increases AlphaBeta production and tau phosphorylation causing GABA neuron dege
- `scifact claim 72, abstract 6076903` label cant_verify, predicted partly: Activator-inhibitor pairs are provided dorsally by Admpchordin.
- `scifact claim 115, abstract 33872649` label contradicted, predicted cant_verify: Anthrax spores can be disposed of easily after they are dispersed.
- `scifact claim 133, abstract 16280642` label supported, predicted partly: Assembly of invadopodia is triggered by focal generation of phosphatidylinositol-3,4-biphosphate and the activation of t
- `scifact claim 141, abstract 6955746` label cant_verify, predicted partly: Auditory entrainment is strengthened when people see congruent visual and auditory information.
- `scifact claim 163, abstract 18872233` label supported, predicted partly: Bariatric surgery has a positive impact on mental health.
- `scifact claim 179, abstract 16322674` label supported, predicted partly: Birth-weight is positively associated with breast cancer.
- `scifact claim 183, abstract 12827098` label contradicted, predicted partly: Bone marrow cells contribute to adult macrophage compartments.
- `scifact claim 185, abstract 18340282` label contradicted, predicted cant_verify: Breast cancer development is determined exclusively by genetic factors.
- `scifact claim 208, abstract 13519661` label supported, predicted contradicted: CHEK2 is not associated with breast cancer.
- `scifact claim 236, abstract 4388470` label supported, predicted partly: Cell autonomous sex determination in somatic cells occurs in Passeriformes.
- `scifact claim 261, abstract 1122279` label supported, predicted partly: Chronic aerobic exercise alters endothelial function, improving vasodilating mechanisms mediated by NO.
- `scifact claim 275, abstract 4961038` label supported, predicted partly: Combining phosphatidylinositide 3-kinase and MEK 1/2 inhibitors is effective at treating KRAS mutant tumors.
- `scifact claim 275, abstract 14241418` label supported, predicted cant_verify: Combining phosphatidylinositide 3-kinase and MEK 1/2 inhibitors is effective at treating KRAS mutant tumors.
- `scifact claim 314, abstract 4347374` label supported, predicted partly: Deamination of cytidine to uridine on the minus strand of viral DNA results in catastrophic G-to-A mutations in the vira
- `scifact claim 324, abstract 2014909` label cant_verify, predicted partly: Deleting Raptor reduces G-CSF levels.
- `scifact claim 343, abstract 5884524` label supported, predicted cant_verify: Diabetic patients with acute coronary syndrome experience increased short-term and long-term risk for bleeding events.
- `scifact claim 350, abstract 16927286` label cant_verify, predicted partly: Discrimination between the initiator and elongation tRNAs depends on the translation initiation factor IF3.
- `scifact claim 354, abstract 8774475` label cant_verify, predicted contradicted: Downregulation and mislocalization of Scribble prevents cell transformation and mammary tumorigenesis.
- `scifact claim 362, abstract 38587347` label cant_verify, predicted partly: During the primary early antibody response activated B cells migrate toward the inner-and outer paracortical areas where
- `scifact claim 380, abstract 19005293` label supported, predicted partly: Enhanced early production of inflammatory chemokines improves viral control in the lung.
- `scifact claim 385, abstract 9767444` label cant_verify, predicted supported: Epigenetic modulating agents (EMAs) modulate antitumor immune response in a cancer model system.
- `scifact claim 411, abstract 14924526` label cant_verify, predicted partly: Febrile seizures reduce the threshold for development of epilepsy.
- `scifact claim 415, abstract 6309659` label supported, predicted cant_verify: Female carriers of the Apolipoprotein E4 (APOE4) allele have increased risk for dementia.
- `scifact claim 431, abstract 28937856` label supported, predicted cant_verify: FoxO3a activation in neuronal death is mediated by reactive oxygen species (ROS).
- `scifact claim 436, abstract 14637235` label supported, predicted partly: Free histones are degraded by a Rad53-dependent mechanism once DNA has been replicated.
- `scifact claim 475, abstract 18678095` label supported, predicted partly: Glycolysis is one of the primary glycometabolic pathways in cells.
- `scifact claim 507, abstract 30774694` label cant_verify, predicted partly: Helminths interfere with immune system control of macrophages activated by IL-4 favor Mycobacterium tuberculosis replica
- `scifact claim 514, abstract 16256507` label cant_verify, predicted partly: High dietary calcium intakes are unnecessary for prevention of secondary hyperparathyroidism in subjects with 25(OH)D le
- `scifact claim 525, abstract 13639330` label supported, predicted partly: Histone demethylase recruitment and a transient decrease in histone methylation is necessary for ligand-dependent induct
- `scifact claim 527, abstract 3863543` label cant_verify, predicted contradicted: Homozygous deletion of murine Sbds gene from osterix-expressing mesenchymal stem and progenitor cells (MPCs) prevents ox
- `scifact claim 528, abstract 5476778` label supported, predicted partly: Human T-lymphotropic virus type-I-associated myelopathy / tropical spastic paraparesis (HAM/TSP) patients produce Immuno
- `scifact claim 539, abstract 13282296` label supported, predicted partly: Hypoglycemia increases the risk of dementia.
- `scifact claim 540, abstract 11886686` label supported, predicted partly: Hypothalamic glutamate neurotransmission is crucial to energy balance.
- `scifact claim 540, abstract 25007443` label cant_verify, predicted partly: Hypothalamic glutamate neurotransmission is crucial to energy balance.
- `scifact claim 552, abstract 1471041` label cant_verify, predicted contradicted: IgA plasma cells that are specific for transglutaminase 2 accumulate in the duodenal mucosa on commencement of a gluten-
- `scifact claim 593, abstract 19675911` label supported, predicted contradicted: Incidence of heart failure decreased by 10% in women since 1979.
- `scifact claim 597, abstract 12779444` label supported, predicted partly: Incidence rates of cervical cancer have decreased.
- `scifact claim 619, abstract 2565138` label cant_verify, predicted contradicted: Increased vessel density along with a reduction in fibrosis decreases the efficacy of chemotherapy treatments.
- `scifact claim 628, abstract 24512064` label cant_verify, predicted partly: Infection of human T-cell lymphotropic virus type 1 is most frequent in individuals of African origin.
- `scifact claim 691, abstract 10991183` label cant_verify, predicted contradicted: Leukemia associated Rho guanine nucleotide-exchange factor represses RhoA in response to SRC activation.
- `scifact claim 692, abstract 24088502` label contradicted, predicted partly: Leuko-increased blood increases infectious complications in red blood cell transfusion.
- `scifact claim 693, abstract 24088502` label supported, predicted contradicted: Leuko-reduced blood reduces infectious complications in red blood cell transfusion.
- `scifact claim 700, abstract 4350400` label cant_verify, predicted contradicted: Localization of PIN1 in the Arabidopsis embryo does not require VPS9a
- `scifact claim 718, abstract 17587795` label contradicted, predicted partly: Low nucleosome occupancy correlates with low methylation levels across species.
- `scifact claim 729, abstract 26851674` label supported, predicted partly: Lymphadenopathy is observed in knockin mouse lacking the SHP-2 MAPK pathway.
- `scifact claim 756, abstract 2831620` label supported, predicted partly: Many proteins in human cells can be post-translationally modified at lysine residues via acetylation.
- `scifact claim 759, abstract 1805641` label contradicted, predicted partly: Mathematical models predict that using Artemisinin-based combination therapy over nongametocytocidal drugs have a dramat
- `scifact claim 770, abstract 15476777` label supported, predicted partly: Metastatic colorectal cancer treated with a single agent fluoropyrimidines resulted in reduced efficacy and lower qualit
- `scifact claim 783, abstract 40632104` label cant_verify, predicted contradicted: Mice without IFN-γ or its receptor are resistant to EAM induced with α-MyHC/CFA.
- `scifact claim 808, abstract 36606083` label supported, predicted contradicted: Most termination events in Okazaki fragments are sequence specific.
- `scifact claim 814, abstract 33387953` label cant_verify, predicted partly: Mutations in G-Beta protein GNB2 are present in many cancers, resulting in loss of interaction with G-alpha subunits and
- `scifact claim 847, abstract 16787954` label contradicted, predicted partly: New drugs for tuberculosis often do not penetrate the necrotic portion of a tuberculosis lesion in high concentrations.
- `scifact claim 852, abstract 13843341` label contradicted, predicted cant_verify: Non-invasive ventilation use should be decreased if there is inadequate response to conventional treatment.
- `scifact claim 870, abstract 195689316` label cant_verify, predicted partly: Obesity decreases life quality.
- `scifact claim 879, abstract 8426046` label contradicted, predicted supported: Occupancy of ribosomes by IncRNAs do not make functional peptides.
- `scifact claim 907, abstract 6923961` label cant_verify, predicted partly: PGE 2 promotes intestinal tumor growth by altering the expression of tumor suppressing and DNA repair genes.
- `scifact claim 921, abstract 1642727` label supported, predicted partly: Participating in six months of physical activity improves cognitive functioning.
- `scifact claim 936, abstract 5483793` label supported, predicted partly: Peroxynitrite is required for nitration of TCR/CD8.
- `scifact claim 956, abstract 12956194` label cant_verify, predicted partly: Pleiotropic coupling of GLP-1R to intracellular effectors promotes distinct profiles of cellular signaling.
- `scifact claim 960, abstract 8780599` label supported, predicted partly: Polymeal nutrition reduces cardiovascular mortality.
- `scifact claim 971, abstract 9764256` label supported, predicted partly: Primary cervical cancer screening with HPV detection has higher longitudinal sensitivity than conventional cytology to d
- `scifact claim 971, abstract 27873158` label supported, predicted partly: Primary cervical cancer screening with HPV detection has higher longitudinal sensitivity than conventional cytology to d
- `scifact claim 971, abstract 28617573` label supported, predicted partly: Primary cervical cancer screening with HPV detection has higher longitudinal sensitivity than conventional cytology to d
- `scifact claim 971, abstract 46695481` label supported, predicted partly: Primary cervical cancer screening with HPV detection has higher longitudinal sensitivity than conventional cytology to d
- `scifact claim 982, abstract 2988714` label supported, predicted partly: Proteins synthesized at the growth cone are ubiquitinated at a higher rate than proteins from the cell body.
- `scifact claim 1019, abstract 11603066` label supported, predicted partly: Rapid phosphotransfer rates govern fidelity in two component systems
- `scifact claim 1020, abstract 9433958` label supported, predicted partly: Rapid up-regulation and higher basal expression of interferon-induced genes increase survival of granule cell neurons th
- `scifact claim 1024, abstract 5373138` label supported, predicted partly: Recurrent mutations occur frequently within CTCF anchor sites adjacent to oncogenes.
- `scifact claim 1041, abstract 16626264` label cant_verify, predicted contradicted: Replacement of histone H2A with H2A.Z slows gene activation in yeasts by stabilizing +1 nucleosomes.
- `scifact claim 1041, abstract 25254425` label contradicted, predicted cant_verify: Replacement of histone H2A with H2A.Z slows gene activation in yeasts by stabilizing +1 nucleosomes.
- `scifact claim 1088, abstract 37549932` label contradicted, predicted partly: Silencing of Bcl2 is important for the maintenance and progression of tumors.
- `scifact claim 1104, abstract 3898784` label supported, predicted partly: Stroke patients with prior use of direct oral anticoagulants have a lower risk of in-hospital mortality than stroke pati
- `scifact claim 1107, abstract 20532591` label supported, predicted partly: Subcutaneous fat depots undergo extensive browning processes after cold exposure.
- `scifact claim 1132, abstract 9283422` label cant_verify, predicted partly: TCR/CD3 microdomains are a required to induce the immunologic synapse to activate T cells.
- `scifact claim 1132, abstract 33499189` label supported, predicted partly: TCR/CD3 microdomains are a required to induce the immunologic synapse to activate T cells.
- `scifact claim 1150, abstract 11369420` label supported, predicted partly: Tetraspanin-3 is a causative factor in the development of acute myelogenous leukemia
- `scifact claim 1187, abstract 52873726` label supported, predicted partly: The YAP1 and TEAD complex tanslocates into the nucleus where it interacts with transcription factors and DNA-binding pro
- `scifact claim 1207, abstract 18909530` label cant_verify, predicted partly: The composition of myosin-II isoform switches from the polarizable B isoform to the more homogenous A isoform during hem
- `scifact claim 1213, abstract 14407673` label cant_verify, predicted partly: The deregulated and prolonged activation of monocytes has deleterious effects in inflammatory diseases.
- `scifact claim 1216, abstract 24142891` label supported, predicted partly: The extracellular domain of TMEM27 is cleaved in human beta cells.
- `scifact claim 1221, abstract 19736671` label contradicted, predicted partly: The genomic aberrations found in matasteses are very similar to those found in the primary tumor.
- `scifact claim 1266, abstract 37480103` label supported, predicted partly: The risk of breast cancer among parous women increases with placental weight of pregnancies, and this association is str
- `scifact claim 1274, abstract 4406819` label supported, predicted partly: The tip of the inner tube of the toxic type VI secretion system (T6SS) antibacterial effector in Escherichia coli (E. co
- `scifact claim 1278, abstract 11335781` label cant_verify, predicted contradicted: The treatment of cancer patients with co-IR blockade does not cause any adverse autoimmune events.
- `scifact claim 1279, abstract 11335781` label cant_verify, predicted partly: The treatment of cancer patients with co-IR blockade precipitates adverse autoimmune events.
- `scifact claim 1282, abstract 23649163` label cant_verify, predicted partly: Therapeutic use of the drug Dapsone to treat pyoderma gangrenous is based on anecdotal evidence.
- `scifact claim 1337, abstract 20231138` label supported, predicted partly: Ubiquitin ligase UBC13 generates a K63-linked polyubiquitin moiety at PCNA K164.
- `scifact claim 1344, abstract 9559146` label cant_verify, predicted partly: Up-regulation of the p53 pathway and related molecular events casues cancer resistance and results in a significantly sh
- `scifact claim 1368, abstract 2425364` label supported, predicted cant_verify: Vitamin D deficiency effects the term of delivery.
- `scifact claim 1385, abstract 306006` label supported, predicted contradicted: cSMAC formation enhances weak ligand signalling.
- `scifact claim 1389, abstract 23895668` label supported, predicted partly: mTORC2 regulates intracellular cysteine levels through xCT inhibition.

### Outage-dependent items

Items whose result depended on a registry or Claude outage, listed whether or not they matched their label. The strict figures treat them as the worst case (lower success rates, higher failure rates); rerun until none remain (unavailable results are not cached), or report them.

Count: 0

- none
