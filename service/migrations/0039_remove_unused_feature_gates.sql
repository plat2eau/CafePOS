delete from public.cafe_feature_entitlement_overrides
where feature_key in ('advanced_analytics', 'multi_outlet', 'native_printer_bridge');

delete from public.plan_feature_entitlements
where feature_key in ('advanced_analytics', 'multi_outlet', 'native_printer_bridge');
