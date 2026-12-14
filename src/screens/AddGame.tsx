import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BggSearchPanel } from '../components/BggSearchPanel';
import { ScreenHeader } from '../components/Layout';
import { Icon } from '../components/Icon';
import { ChipButton, Cover, Stars } from '../components/ui';
import { useToast } from '../components/toastContext';
import { repo } from '../db/repo';
import { validateManual, type ManualErrors, type ManualInput } from '../domain/manualForm';
import { APP_TYPES, type AppType, type Desire } from '../domain/types';
import btn from '../components/Button.module.css';
import s from './AddGame.module.css';

/** Réduit une photo à 320 px (JPEG) pour la stocker dans la base sans l'alourdir. */
async function shrinkImage(file: File, size = 320): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}

const EMPTY: ManualInput = {
  name: '',
  minPlayers: '2',
  maxPlayers: '4',
  minTime: '30',
  maxTime: '',
  types: [],
};

/** Saisie manuelle d'un jeu (`mode="jeu"`) ou d'un souhait (`mode="souhait"`). */
export default function AddGame({ mode = 'jeu' }: { mode?: 'jeu' | 'souhait' }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [input, setInput] = useState<ManualInput>(EMPTY);
  const [errors, setErrors] = useState<ManualErrors>({});
  const [image, setImage] = useState<string | undefined>();
  const [desire, setDesire] = useState<Desire>(2);
  const [saving, setSaving] = useState(false);
  const isWish = mode === 'souhait';

  const set = (k: keyof ManualInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setInput((v) => ({ ...v, [k]: e.target.value }));
  const toggleType = (t: AppType) =>
    setInput((v) => ({
      ...v,
      types: v.types.includes(t) ? v.types.filter((x) => x !== t) : [...v.types, t],
    }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = validateManual(input);
    if (!r.ok) {
      setErrors(r.errors);
      const first = Object.keys(r.errors)[0];
      document.getElementById(`f-${first}`)?.focus();
      return;
    }
    setSaving(true);
    const types = APP_TYPES.filter((t) => r.value.types.includes(t));
    if (isWish) {
      await repo.addWish({ ...r.value, types, thumbnail: image, desire });
      toast(`${r.value.name} rejoint tes souhaits !`, 'lagon');
      navigate('/souhaits', { replace: true });
    } else {
      const { id } = await repo.addGame({
        ...r.value,
        types,
        thumbnail: image,
        image,
        bggCategories: [],
        bggMechanics: [],
        source: 'manual',
      });
      toast(`${r.value.name} rejoint ta pile !`, 'lagon');
      navigate(`/jeu/${id}`, { replace: true });
    }
  };

  const field = (
    k: keyof ManualInput,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label className={s.field}>
      <span className="label">{label}</span>
      <input
        id={`f-${k}`}
        value={input[k] as string}
        onChange={set(k)}
        aria-invalid={!!errors[k]}
        aria-describedby={errors[k] ? `e-${k}` : undefined}
        {...props}
      />
      {errors[k] && (
        <span id={`e-${k}`} className={s.error}>
          {errors[k]}
        </span>
      )}
    </label>
  );

  return (
    <>
      <ScreenHeader title={isWish ? 'Nouveau souhait' : 'Ajouter un jeu'}>
        <button className={btn.iconBtn} onClick={() => navigate(-1)} aria-label="Retour">
          <Icon name="retour" />
        </button>
      </ScreenHeader>

      <BggSearchPanel mode={mode} />

      {!isWish && (
        <Link to="/importer" className={s.importLink}>
          <Icon name="ludotheque" size={20} />
          Importer toute ma collection BGG
        </Link>
      )}

      <h2 className={s.manualTitle}>Ou saisis-le à la main</h2>

      <form className={s.form} onSubmit={submit} noValidate>
        {field('name', 'Nom du jeu', { autoComplete: 'off', required: true, placeholder: 'Ex. : Azul' })}

        <fieldset className={s.group}>
          <legend className="label">Joueurs</legend>
          <div className={s.pair}>
            {field('minPlayers', 'Min', { inputMode: 'numeric', required: true })}
            {field('maxPlayers', 'Max', { inputMode: 'numeric', placeholder: 'idem' })}
          </div>
        </fieldset>

        <fieldset className={s.group}>
          <legend className="label">Durée (minutes)</legend>
          <div className={s.pair}>
            {field('minTime', 'Min', { inputMode: 'numeric', required: true })}
            {field('maxTime', 'Max', { inputMode: 'numeric', placeholder: 'idem' })}
          </div>
        </fieldset>

        <fieldset className={s.group}>
          <legend className="label">Types de jeu</legend>
          <div className={s.chips}>
            {APP_TYPES.map((t) => (
              <ChipButton key={t} pressed={input.types.includes(t)} onClick={() => toggleType(t)}>
                {t}
              </ChipButton>
            ))}
          </div>
        </fieldset>

        {isWish && (
          <fieldset className={s.group}>
            <legend className="label">Niveau d’envie</legend>
            <Stars value={desire} onChange={setDesire} name={input.name || 'ce jeu'} />
          </fieldset>
        )}

        <div className={s.group}>
          <span className="label">Image (facultative)</span>
          <div className={s.imageRow}>
            <Cover name={input.name || '?'} src={image} size={72} radius={18} />
            <label className={`${btn.btn} ${btn.secondary} ${btn.small}`}>
              {image ? 'Changer la photo' : 'Choisir une photo'}
              <input
                type="file"
                accept="image/*"
                className="visually-hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setImage(await shrinkImage(f));
                }}
              />
            </label>
            {image && (
              <button type="button" className={s.linkBtn} onClick={() => setImage(undefined)}>
                Retirer
              </button>
            )}
          </div>
        </div>

        <button type="submit" className={`${btn.btn} ${btn.primary}`} disabled={saving}>
          {isWish ? 'Ajouter à mes souhaits' : 'Ajouter à ma ludothèque'}
        </button>
      </form>
    </>
  );
}
