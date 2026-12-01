import { ciudadesDe, DEPARTAMENTOS } from '@bryball/core';

interface Props {
  idPrefix: string;
  department: string;
  city: string;
  onChange: (department: string, city: string) => void;
  errors?: { department?: string; city?: string };
  required?: boolean;
}

/** Departamento y ciudad de Colombia: la lista de ciudades depende del departamento elegido. */
export function PlaceFields({ idPrefix, department, city, onChange, errors = {}, required = true }: Props) {
  const ciudades = ciudadesDe(department);
  const req = required && <span className="req">*</span>;
  return (
    <>
      <div className={`field ${errors.department ? 'has-error' : ''}`}>
        <label htmlFor={`${idPrefix}-department`}>Departamento {req}</label>
        <select
          id={`${idPrefix}-department`}
          name="department"
          autoComplete="address-level1"
          value={department}
          aria-invalid={!!errors.department || undefined}
          aria-describedby={errors.department ? `${idPrefix}-department-err` : undefined}
          onChange={(e) => {
            const dep = e.target.value;
            const list = ciudadesDe(dep);
            // Si el departamento tiene una sola ciudad (Bogotá D.C., Amazonas…) queda elegida
            onChange(dep, list.length === 1 ? list[0]! : list.includes(city) ? city : '');
          }}
        >
          <option value="">Elige el departamento</option>
          {DEPARTAMENTOS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        {errors.department && (
          <span className="err" id={`${idPrefix}-department-err`}>
            {errors.department}
          </span>
        )}
      </div>
      <div className={`field ${errors.city ? 'has-error' : ''}`}>
        <label htmlFor={`${idPrefix}-city`}>Ciudad {req}</label>
        <select
          id={`${idPrefix}-city`}
          name="city"
          autoComplete="address-level2"
          value={city}
          disabled={!department}
          aria-invalid={!!errors.city || undefined}
          aria-describedby={errors.city ? `${idPrefix}-city-err` : undefined}
          onChange={(e) => onChange(department, e.target.value)}
        >
          <option value="">{department ? 'Elige la ciudad' : 'Primero elige el departamento'}</option>
          {ciudades.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {errors.city && (
          <span className="err" id={`${idPrefix}-city-err`}>
            {errors.city}
          </span>
        )}
      </div>
    </>
  );
}
