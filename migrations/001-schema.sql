-- Reference data (public) and Elmhurst admissions data (demo, standing in for Informer datasets).

CREATE TABLE data_source (
    key text PRIMARY KEY,
    label text NOT NULL,
    url text NOT NULL,
    kind text NOT NULL
);

-- WICHE Knocking at the College Door: Illinois HS graduates by graduating class.
CREATE TABLE il_hs_graduates (
    class_year int PRIMARY KEY,
    public_grads int NOT NULL,
    private_grads int NOT NULL,
    total_grads int NOT NULL,
    projected boolean NOT NULL
);

-- ISBE Report Card: statewide public enrollment by grade, Oct 1 of school_year_start.
CREATE TABLE il_public_enrollment_grade (
    school_year_start int NOT NULL,
    grade text NOT NULL,
    students int NOT NULL,
    PRIMARY KEY (school_year_start, grade)
);

CREATE TABLE il_public_enrollment_total (
    school_year_start int PRIMARY KEY,
    students int NOT NULL
);

-- ISBE Report Card: public enrollment by county (school rows summed by county).
CREATE TABLE il_county_enrollment (
    county text NOT NULL,
    region text NOT NULL,
    school_year_start int NOT NULL,
    grade9 int NOT NULL,
    grade10 int NOT NULL,
    grade11 int NOT NULL,
    grade12 int NOT NULL,
    total_pk12 int NOT NULL,
    total_pk12_2018 int,
    PRIMARY KEY (county, school_year_start)
);

-- Elmhurst Data Book: published fall census and freshman funnel totals.
CREATE TABLE elm_fall_profile (
    fall int PRIMARY KEY,
    applicants int NOT NULL,
    admits int NOT NULL,
    new_ft_freshmen int NOT NULL,
    new_ft_transfers int NOT NULL,
    ug_headcount int NOT NULL,
    ftft_retention numeric(5,3),
    pell_share_ug numeric(5,3),
    tuition_fees numeric(10,2) NOT NULL
);

-- DEMO: first-time first-year funnel by Pell status (reconciles to elm_fall_profile).
CREATE TABLE elm_ftfy_funnel (
    fall int NOT NULL,
    pell boolean NOT NULL,
    admits int NOT NULL,
    deposits int NOT NULL,
    enrolled int NOT NULL,
    PRIMARY KEY (fall, pell)
);

-- DEMO: melted depositors by when they withdrew.
CREATE TABLE elm_melt_timing (
    fall int NOT NULL,
    pell boolean NOT NULL,
    stage text NOT NULL,
    stage_order int NOT NULL,
    melted int NOT NULL,
    PRIMARY KEY (fall, pell, stage)
);

-- DEMO: entering cohorts with the discount rate they entered at.
CREATE TABLE elm_cohort (
    fall int NOT NULL,
    student_type text NOT NULL CHECK (student_type IN ('first-year', 'transfer')),
    pell boolean NOT NULL,
    enrolled int NOT NULL,
    discount_rate numeric(5,4) NOT NULL,
    PRIMARY KEY (fall, student_type, pell)
);

-- DEMO: share of an entering cohort still enrolled k falls later.
CREATE TABLE elm_retention_curve (
    curve text NOT NULL,
    year_index int NOT NULL,
    rate numeric(5,4) NOT NULL,
    PRIMARY KEY (curve, year_index)
);

-- DEMO: full-time undergraduate net tuition by fall.
CREATE TABLE elm_fall_revenue (
    fall int PRIMARY KEY,
    ft_headcount int NOT NULL,
    ft_headcount_pell int NOT NULL,
    net_tuition numeric(14,0) NOT NULL,
    net_tuition_pell numeric(14,0) NOT NULL,
    tuition_fees numeric(10,2) NOT NULL
);

-- DEMO: new first-years by county of residence.
CREATE TABLE elm_new_student_origin (
    fall int NOT NULL,
    county text NOT NULL,
    pell boolean NOT NULL,
    students int NOT NULL,
    PRIMARY KEY (fall, county, pell)
);

CREATE TABLE fafsa_cycle (
    cycle text PRIMARY KEY,
    entering_fall int NOT NULL,
    launched text NOT NULL,
    note text NOT NULL,
    disrupted boolean NOT NULL DEFAULT false
);
