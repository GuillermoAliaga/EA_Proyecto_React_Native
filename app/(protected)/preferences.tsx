import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ActivitiesMap } from '../../src/components/domain/ActivitiesMap';
import { ScreenWrapper } from '../../src/components/layout/ScreenWrapper';
import { AppBadge } from '../../src/components/ui/AppBadge';
import { AppButton } from '../../src/components/ui/AppButton';
import { AppCard } from '../../src/components/ui/AppCard';
import { AppInput } from '../../src/components/ui/AppInput';
import { ErrorView, LoadingView } from '../../src/components/ui/StateViews';
import { useTheme } from '../../src/context/ThemeContext';
import { useToast } from '../../src/context/ToastContext';
import type { CategoryOption } from '../../src/services/category.service';
import { getCategories } from '../../src/services/category.service';
import { reverseGeocode, searchAddress } from '../../src/services/nominatim.service';
import { getMyPreferences, updateMyPreferences } from '../../src/services/user.service';
import type { UserPreferences } from '../../src/models/user.model';

const FALLBACK_CATEGORIES: CategoryOption[] = [{ name: 'Deportes', slug: 'SPORT', subcategories: [] }, { name: 'Ocio', slug: 'LEISURE', subcategories: [] }];
const RADII = [5, 10, 25, 50];
type Suggestion = Awaited<ReturnType<typeof searchAddress>>[number];
function normalized(values: string[]) { return [...new Set(values.map((value) => value.trim().toUpperCase()).filter(Boolean))]; }
function validLocation(location: UserPreferences['location']) {
  if (!location) return true;
  const [lon, lat] = location.coordinates;
  return Boolean(location.addressName.trim()) && Number.isFinite(lon) && lon >= -180 && lon <= 180 && Number.isFinite(lat) && lat >= -90 && lat <= 90;
}
export default function PreferencesScreen() {
  const { colors } = useTheme(); const { showToast } = useToast();
  const [categories, setCategories] = useState<CategoryOption[]>([]); const [selected, setSelected] = useState<string[]>([]);
  const [radiusText, setRadiusText] = useState('10'); const [location, setLocation] = useState<UserPreferences['location']>(null);
  const [query, setQuery] = useState(''); const [chosenAddress, setChosenAddress] = useState(''); const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState<string | null>(null);
  const chosenRef = useRef('');
  useEffect(() => { const controller = new AbortController(); void Promise.all([getCategories(controller.signal), getMyPreferences(controller.signal)]).then(([items, prefs]) => {
    const usable = items.length ? items : FALLBACK_CATEGORIES; setCategories(usable);
    setSelected(normalized(prefs.favoriteCategories ?? [])); setRadiusText(String(prefs.radiusKm ?? 10));
    const loc = prefs.location && validLocation(prefs.location) ? { addressName: prefs.location.addressName, coordinates: prefs.location.coordinates } : null;
    setLocation(loc); setQuery(loc?.addressName ?? ''); setChosenAddress(loc?.addressName ?? ''); chosenRef.current = loc?.addressName ?? '';
  }).catch((e: unknown) => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'No se pudieron cargar las preferencias.'); }).finally(() => { if (!controller.signal.aborted) setLoading(false); }); return () => controller.abort(); }, []);
  useEffect(() => { const value = query.trim(); if (value.length < 3 || value === chosenRef.current) { setSuggestions([]); return; }
    const controller = new AbortController(); const timer = setTimeout(() => { void searchAddress(value, controller.signal).then(setSuggestions).catch(() => { if (!controller.signal.aborted) setSuggestions([]); }); }, 400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);
  if (loading) return <LoadingView title="Cargando preferencias..." />;
  if (error) return <ErrorView title="No se pudieron cargar las preferencias" description={error} onRetry={() => { setError(null); setLoading(true); void Promise.all([getCategories(), getMyPreferences()]).then(([items, prefs]) => { setCategories(items.length ? items : FALLBACK_CATEGORIES); setSelected(normalized(prefs.favoriteCategories ?? [])); setRadiusText(String(prefs.radiusKm ?? 10)); const loc = prefs.location ?? null; setLocation(loc); setQuery(loc?.addressName ?? ''); setChosenAddress(loc?.addressName ?? ''); chosenRef.current = loc?.addressName ?? ''; }).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Error de carga')).finally(() => setLoading(false)); }} />;
  const radius = Number(radiusText); const radiusValid = Number.isFinite(radius) && radius >= 1; const locationValid = validLocation(location);
  const choose = (result: Suggestion) => { const next = { addressName: result.label, coordinates: result.coordinates }; setLocation(next); setQuery(result.label); setChosenAddress(result.label); chosenRef.current = result.label; setSuggestions([]); };
  const onMapSelected = (coordinates: [number, number], addressName: string) => { const next = { addressName, coordinates }; setLocation(next); setQuery(addressName); setChosenAddress(addressName); chosenRef.current = addressName; setSuggestions([]); };
  const save = async () => { if (!radiusValid) { showToast('El radio máximo debe ser mayor o igual a 1 km.'); return; } if (!locationValid) { showToast('La ubicación requiere dirección y coordenadas válidas.'); return; }
    try { setSaving(true); const result = await updateMyPreferences({ favoriteCategories: normalized(selected), radiusKm: radius, location }); setSelected(normalized(result.favoriteCategories)); setRadiusText(String(result.radiusKm)); setLocation(result.location); showToast('Preferencias guardadas correctamente.'); } catch (e) { showToast(e instanceof Error ? e.message : 'No se pudieron guardar las preferencias.'); } finally { setSaving(false); }
  };
  return <ScreenWrapper scroll><View style={styles.heading}><Text style={[styles.title, { color: colors.text }]}>Preferencias</Text><Text style={[styles.subtitle, { color: colors.textSecondary }]}>Personaliza tus recomendaciones y zona de interés.</Text></View>
    <AppCard style={styles.card}><Text style={[styles.section, { color: colors.text }]}>Categorías favoritas</Text><Text style={[styles.help, { color: colors.textSecondary }]}>Puedes elegir más de una.</Text><View style={styles.chips}>{categories.map((category) => { const active = selected.includes(category.slug); return <Pressable key={category.slug} accessibilityRole="checkbox" accessibilityState={{ checked: active }} onPress={() => setSelected((current) => active ? current.filter((value) => value !== category.slug) : normalized([...current, category.slug]))}><AppBadge label={category.name} variant={active ? 'sport' : 'default'} dot={active} /></Pressable>; })}</View></AppCard>
    <AppCard style={styles.card}><Text style={[styles.section, { color: colors.text }]}>Zona de interés</Text><AppInput label="Buscar dirección" value={query} onChangeText={setQuery} placeholder="Escribe al menos 3 caracteres" autoCorrect={false} />
      {suggestions.map((item, index) => <Pressable key={`${item.coordinates.join(',')}-${index}`} onPress={() => choose(item)} style={[styles.suggestion, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}><Text style={{ color: colors.text }}>{item.label}</Text></Pressable>)}
      {location ? <View style={styles.locationRow}><Text style={[styles.locationText, { color: colors.textSecondary }]} numberOfLines={2}>{chosenAddress || location.addressName}</Text><AppButton title="Limpiar ubicación" size="sm" variant="danger" onPress={() => { setLocation(null); setQuery(''); setChosenAddress(''); chosenRef.current = ''; setSuggestions([]); }} /></View> : null}
      <Text style={[styles.mapHint, { color: colors.textSecondary }]}>También puedes tocar el mapa para elegir el punto.</Text>
      <ActivitiesMap activities={[]} role="USER" onToggleParticipation={() => undefined} selectingLocation selectedCoordinates={location?.coordinates ?? null} onLocationSelected={onMapSelected} radiusKm={radiusValid ? radius : 10} showSearch={false} />
    </AppCard>
    <AppCard style={styles.card}><Text style={[styles.section, { color: colors.text }]}>Radio de búsqueda</Text><View style={styles.chips}>{RADII.map((value) => <Pressable key={value} onPress={() => setRadiusText(String(value))}><AppBadge label={`${value} km`} variant={radius === value ? 'mint' : 'default'} dot={radius === value} /></Pressable>)}</View><AppInput label="Radio personalizado (km)" value={radiusText} onChangeText={setRadiusText} keyboardType="decimal-pad" placeholder="10" />{!radiusValid ? <Text style={[styles.validation, { color: colors.danger }]}>El radio máximo debe ser mayor o igual a 1 km.</Text> : null}</AppCard>
    <AppButton title="Guardar preferencias" onPress={() => void save()} loading={saving} disabled={saving} />
  </ScreenWrapper>;
}
const styles = StyleSheet.create({ heading: { gap: 5 }, title: { fontSize: 24, fontWeight: '800' }, subtitle: { fontSize: 14, lineHeight: 20 }, card: { gap: 12 }, section: { fontSize: 17, fontWeight: '800' }, help: { fontSize: 13 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 }, suggestion: { padding: 12, borderWidth: 1, borderRadius: 12 }, locationRow: { gap: 8 }, locationText: { fontSize: 13, lineHeight: 18 }, mapHint: { fontSize: 13 }, validation: { fontSize: 12, fontWeight: '600' } });
