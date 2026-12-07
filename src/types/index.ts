export type Credibility = 'high' | 'medium' | 'pending' | string;
export type SystemRunStatus = 'success' | 'partial' | 'failed' | 'no_new_data' | string;

export interface SourceHealth {
  name: string;
  tier?: string;
  status: string;
  last_checked: string;
  items_fetched: number;
  error?: string | null;
}

export interface SystemLog {
  timestamp: string;
  level: string;
  message: string;
}

export interface SystemStatus {
  last_success_at: string;
  last_run_at: string;
  status: SystemRunStatus;
  counts: {
    today_intel: number;
    today_policies: number;
    monitored_companies: number;
    new_funding: number;
    new_expansion: number;
    new_opportunities: number;
    high_priority_opportunities: number;
    chain_leaders?: number;
    supporting_enterprises?: number;
    tech_items?: number;
  };
  sources_health: SourceHealth[];
  token_usage: {
    daily_tokens: number;
    estimated_cost_cny: number;
    budget_limit_cny: number;
    model?: string;
  };
  logs: SystemLog[];
}

export interface PolicyItem {
  id: string;
  title: string;
  issuer: string;
  level: 'national' | 'local' | 'tianjin' | string;
  region: string;
  publish_date: string;
  effective_date: string;
  status: 'official' | 'draft' | 'not_effective' | 'repealed' | string;
  source_url: string;
  core_clauses: string[];
  chain_segments: string[];
  target_enterprises: string[];
  eligibility: string;
  support_details: string;
  investment_impact: string;
  tianjin_reference_value: string;
  recommended_actions: string[];
  credibility: Credibility;
  verified_status?: string;
}

export interface TechItem {
  id: string;
  title: string;
  direction: 'autonomous' | 'assisted' | string;
  category: string;
  publish_date: string;
  event_date: string;
  source_name: string;
  source_url: string;
  summary: string;
  problem_solved: string;
  stage: 'rd' | 'pilot' | 'commercial_validation' | 'mass_production' | string;
  barriers: string;
  constraints: string;
  key_players: string[];
  substitution_potential: string;
  downstream_impact: string;
  tianjin_fit: string;
  scores: {
    maturity: number;
    commercialization: number;
    investment_value: number;
  };
  credibility: Credibility;
}

export interface ChainNode {
  id: string;
  name: string;
  layer: 'upstream' | 'midstream' | 'downstream' | 'support' | string;
  description: string;
  tianjin_status: 'strong' | 'weak' | 'missing' | string;
  tianjin_evidence: string;
  national_clusters: string[];
  company_ids: string[];
}

export interface ChainEdge {
  source: string;
  target: string;
  relation: string;
  confirmed: boolean;
}

export interface TianjinComparisonRow {
  city: string;
  positioning?: string;
  core_strengths?: string;
  strengths?: string;
  key_gaps?: string;
  weaknesses?: string;
  key_clusters?: string;
  policies?: string;
  representative_entities?: string[];
  representative_companies?: string | string[];
  tianjin_lesson?: string;
  [key: string]: unknown;
}

export interface ChainData {
  nodes: ChainNode[];
  edges: ChainEdge[];
  tianjin_comparison: TianjinComparisonRow[];
}

export interface FundingRound {
  round: string;
  date: string;
  amount: string;
  investors: string[];
  source_url?: string;
}

export interface CompanyRelationship {
  target_company_id: string;
  target_name: string;
  type: string;
  confirmed: boolean;
  source_url?: string;
}

export interface CompanyTimelineEvent {
  date: string;
  event: string;
  category: string;
  source_url?: string;
}

export interface CompanySource {
  title: string;
  url: string;
  date?: string;
}

export interface Company {
  id: string;
  name: string;
  short_name: string;
  former_names: string[];
  role: 'chain_leader' | 'supporting' | string;
  website: string;
  founded_year: number | string;
  headquarters: string;
  registration_place: string;
  leadership: string;
  ownership_type: string;
  listing_status: string;
  stock_code: string | null;
  track: string;
  chain_layer: string;
  chain_nodes: string[];
  tech_profile: {
    core_tech: string;
    products: string[];
    tech_route: string;
    ip_barriers: string;
    competitiveness: string;
    mass_production_status: string;
    competitors: string[];
  };
  financials: {
    revenue: string;
    growth: string;
    profitability: string;
    employees: string;
    capex: string;
    capacity: string;
    customers_orders: string;
    manufacturing_bases: string;
    rd_centers: string;
    business_model: string;
    commercial_stage: string;
    data_notes: string;
  };
  capital: {
    rounds: FundingRound[];
    valuation: string;
    industrial_capital: string;
    gov_fund_participation: string;
    ipo_progress: string;
    recent_moves: string;
  };
  expansion: {
    hq: string;
    rd_bases: string;
    prod_bases: string;
    landed_projects: string;
    recent_expansion: string;
    capacity_plans: string;
    new_subsidiaries: string;
    hiring_signals: string;
    project_announcements: string;
  };
  investment_research: {
    stage: string;
    key_resource_needs: string;
    expansion_demand: string;
    tianjin_match_score: number | null;
    tianjin_match_reason: string;
    target_project_types: string[];
    entry_points: string[];
    obstacles: string[];
    verify_questions: string[];
    strategy: string;
    credibility: Credibility;
    updated_at: string;
  };
  relationships: CompanyRelationship[];
  timeline: CompanyTimelineEvent[];
  sources: CompanySource[];
}

export interface FundingEvent {
  id: string;
  company_id: string;
  company_name: string;
  track: string;
  round: string;
  amount: string;
  currency?: string;
  date: string;
  investors: string[];
  gov_fund: string | boolean;
  region: string;
  source_name: string;
  source_url: string;
  credibility: Credibility;
}

export interface MarketSizeItem {
  id?: string;
  segment: string;
  metric?: string;
  year: number | string;
  value: number | string;
  unit: string;
  yoy_growth?: string;
  caliber: string;
  source_name: string;
  source_url: string;
  note?: string;
}

export interface SalesDeliveryItem {
  company_id?: string;
  company_name?: string;
  company?: string;
  category?: string;
  metric: string;
  period?: string;
  value: string | number;
  unit?: string;
  yoy?: string;
  caliber: string;
  source_name: string;
  source_url: string;
}

export interface RegionalDistributionItem {
  region: string;
  companies_count: number;
  funding_events?: number;
  policy_highlights?: string;
  cluster_focus?: string;
  policy_count?: number;
  focus_tracks?: string[];
  highlight?: string;
}

export interface TrendPoint {
  date: string;
  autonomous_attention?: number;
  assisted_attention?: number;
  v2x_attention?: number;
  policy_attention?: number;
  media_attention?: number;
  policy_mentions?: number;
  funding_count?: number;
  tech_signals?: number;
  real_growth_note?: string;
  [key: string]: unknown;
}

export interface TianjinCityDimensionRow {
  dimension: string;
  tianjin: string;
  beijing: string;
  hefei: string;
  wuhan: string;
}

export interface MarketData {
  data_integrity_note?: string;
  market_sizes: MarketSizeItem[];
  sales_deliveries: SalesDeliveryItem[];
  regional_distribution: RegionalDistributionItem[];
  trend_series: {
    metric_definition?: string;
    days7: TrendPoint[];
    days30: TrendPoint[];
    days90: TrendPoint[];
  };
  tianjin_special: {
    local_foundation: Array<{ pillar?: string; title?: string; detail: string; evidence?: string } | string>;
    gap_analysis: Array<{ segment: string; status?: string; gap_detail?: string; gap?: string; priority?: string } | string>;
    target_list: Array<{
      company_id?: string;
      company_name: string;
      track?: string;
      target_project?: string;
      project_type?: string;
      priority?: string;
      rationale?: string;
      reason?: string;
    }>;
    city_comparison: Array<TianjinCityDimensionRow | TianjinComparisonRow>;
    strategies: Array<{ title: string; detail: string } | string>;
  };
}

export interface ScoreBreakdown {
  industry_match: number | null;
  expansion_signal: number | null;
  tech_value: number | null;
  financial_capital: number | null;
  local_fit: number | null;
  feasibility: number | null;
}

export interface Opportunity {
  id: string;
  company_id: string;
  company_name: string;
  track: string;
  trigger_type: string;
  trigger_event: string;
  event_date: string;
  signal_classification: 'confirmed_project' | 'public_expansion_plan' | 'ai_inferred_opportunity' | string;
  analysis: string;
  project_types: string[];
  total_score: number | null;
  grade: 'S' | 'A' | 'B' | 'C' | 'pending' | string;
  score_breakdown: ScoreBreakdown;
  score_rationale: Record<keyof ScoreBreakdown, string>;
  credibility: Credibility;
  tianjin_significance: string;
  outreach_direction: string;
  verify_items: string[];
  strategy_9q: {
    why_attract: string;
    needs: string;
    tianjin_offerings: string;
    entry_project: string;
    local_synergy: string;
    fund_needed: string;
    scenario_needed: string;
    city_comparison: string;
    next_steps: string;
  };
  source_name: string;
  source_url: string;
  updated_at: string;
}

export interface DailyBriefTopIntel {
  id?: string;
  title: string;
  category: string;
  summary: string;
  impact_on_tianjin?: string;
  related_type?: 'policy' | 'tech' | 'company' | 'opportunity' | 'funding' | string;
  related_id?: string;
  target_type?: 'policy' | 'tech' | 'company' | 'opportunity' | 'funding' | string;
  target_id?: string;
  source_name: string;
  source_url: string;
  credibility?: Credibility;
  date?: string;
}

export interface PriorityActionItem {
  priority: string;
  action: string;
  owner_role?: string;
  target_company?: string;
}

export interface DailyBrief {
  date: string;
  title?: string;
  executive_summary?: string;
  summary?: string;
  top5_intel?: DailyBriefTopIntel[];
  top_intel?: DailyBriefTopIntel[];
  section_highlights?: {
    policy?: string;
    technology?: string;
    capital?: string;
    opportunities?: string;
  };
  policy_highlights?: string[];
  tech_highlights?: string[];
  capital_highlights?: string[];
  opportunity_highlights?: string[];
  tianjin_recommendations: string[];
  priority_actions: Array<PriorityActionItem | string>;
  generated_at?: string;
}

export interface PeriodicReport {
  id: string;
  period: string;
  title: string;
  publish_date: string;
  summary?: string;
  executive_summary?: string;
  key_metrics?: Record<string, number>;
  highlights?: string[];
  next_week_focus?: string[];
  industry_trends?: string[];
  tianjin_positioning_advice?: string[];
  key_trends?: string[];
  tianjin_actions?: string[];
}

export interface HistoryIndexEntry {
  id?: string;
  date: string;
  type?: string;
  title?: string;
  summary?: string;
  counts?: {
    policies?: number;
    tech_items?: number;
    companies?: number;
    funding?: number;
    opportunities?: number;
  };
  snapshot_note?: string;
  items_count?: number;
  status?: string;
  archive_path?: string;
}

export interface AllRadarData {
  status: SystemStatus | null;
  dailyBrief: DailyBrief | null;
  policies: PolicyItem[];
  techItems: TechItem[];
  chain: ChainData | null;
  companies: Company[];
  funding: FundingEvent[];
  market: MarketData | null;
  opportunities: Opportunity[];
  weeklyReports: PeriodicReport[];
  monthlyReports: PeriodicReport[];
  historyIndex: HistoryIndexEntry[];
}
