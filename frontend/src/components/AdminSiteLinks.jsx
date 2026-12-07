import { useState } from 'react';
import { siteLinkDestinations } from '../data/siteChrome.js';

const socialIcons = ['website', 'facebook', 'instagram', 'youtube', 'linkedin', 'email'];

function PageDestination({ value, onChange, placeholder }) {
  const [customValue, setCustomValue] = useState(null);
  const page = customValue !== value && siteLinkDestinations.some(([, path]) => path === value) ? value : '';

  return (
    <div className="admin-page-destination">
      <label>
        Destination
        <select value={page} onChange={(event) => {
          const path = event.target.value;
          setCustomValue(path ? null : '');
          onChange(path);
        }}>
          <option value="">Custom link</option>
          {siteLinkDestinations.map(([labelKey, path]) => (
            <option key={path} value={path}>{placeholder(labelKey, 'en') || path}</option>
          ))}
        </select>
      </label>
      {!page && (
        <label>
          Custom path or URL
          <input required value={value} placeholder="/about or https://…" onChange={(event) => {
            setCustomValue(event.target.value);
            onChange(event.target.value);
          }} />
        </label>
      )}
    </div>
  );
}

function LinkList({ title, rows, onChange, placeholder, allowSubmenus = false, social = false }) {
  function update(index, changes) {
    onChange(rows.map((row, rowIndex) => rowIndex === index ? { ...row, ...changes } : row));
  }

  function move(index, direction) {
    const next = [...rows];
    const target = index + direction;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <div className="admin-link-list">
      <div className="admin-link-list-heading">
        <h3>{title}</h3>
        <button className="admin-button" type="button" onClick={() => onChange([...rows, social ? { label: '', url: '', iconPath: 'website' } : { to: '', labelEn: '', labelSq: '' }])}>
          Add link
        </button>
      </div>
      {rows.map((row, index) => (
        <div className="admin-link-row" key={index}>
          <div className="admin-link-fields">
            {social ? (
              <>
                <label>Label<input value={row.label ?? ''} onChange={(event) => update(index, { label: event.target.value })} /></label>
                <label>Icon<select value={row.iconPath || row.icon || 'website'} onChange={(event) => update(index, { iconPath: event.target.value })}>
                  {socialIcons.map((icon) => <option key={icon} value={icon}>{icon}</option>)}
                </select></label>
              </>
            ) : (
              <>
                <label>English<input value={row.labelEn ?? ''} placeholder={placeholder(row.labelKey, 'en')} onChange={(event) => update(index, { labelEn: event.target.value })} /></label>
                <label>Albanian<input value={row.labelSq ?? ''} placeholder={placeholder(row.labelKey, 'sq')} onChange={(event) => update(index, { labelSq: event.target.value })} /></label>
              </>
            )}
            {social ? (
              <label>Destination<input required value={row.url ?? ''} placeholder="https://…" onChange={(event) => update(index, { url: event.target.value })} /></label>
            ) : (
              <PageDestination value={row.to ?? ''} placeholder={placeholder} onChange={(to) => update(index, { to })} />
            )}
          </div>
          <div className="admin-link-controls">
            <button type="button" aria-label="Move link up" title="Move link up" disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
            <button type="button" aria-label="Move link down" title="Move link down" disabled={index === rows.length - 1} onClick={() => move(index, 1)}>↓</button>
            <button type="button" onClick={() => onChange(rows.filter((_, rowIndex) => rowIndex !== index))}>Remove</button>
          </div>
          {allowSubmenus && (
            <details className="admin-link-dropdown">
              <summary>Dropdown links{row.children?.length ? ` (${row.children.length})` : ''}</summary>
              <LinkList title="Dropdown order" rows={row.children ?? []} placeholder={placeholder} onChange={(children) => update(index, { children })} />
            </details>
          )}
        </div>
      ))}
    </div>
  );
}

export default function AdminSiteLinks({ section, draft, onChange, onUpload, placeholder, logoPreview }) {
  const lists = section === 'navigation'
    ? [['links', 'Main menu']]
    : [['navigation', 'Navigation column'], ['work', 'Work column'], ['social', 'Social links']];

  return (
    <section className="admin-settings-section admin-site-links">
      <h2>{section === 'navigation' ? 'Header' : 'Footer'} links and logo</h2>
      <div className="admin-site-logo">
        <img src={logoPreview} alt="Logo preview" />
        <label>Logo image path<input value={draft.logoPath ?? ''} placeholder="Use the site logo" onChange={(event) => onChange('logoPath', event.target.value)} /></label>
        <label>Upload logo<input type="file" accept="image/*" onChange={onUpload} /></label>
      </div>
      {lists.map(([key, title]) => (
        <LinkList key={key} title={title} rows={draft[key]} placeholder={placeholder} social={key === 'social'}
          allowSubmenus={section === 'navigation'} onChange={(rows) => onChange(key, rows)} />
      ))}
    </section>
  );
}
