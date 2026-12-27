import styles from "./admin.module.scss";

// rows become cards on a phone, so each cell carries its column's name
export default function Table({ section, rows, act }) {
  if (rows.length === 0) {
    return <p className={styles.empty}>{section.empty}</p>;
  }
  return (
    <div className={styles.table}>
      <table>
        <thead>
          <tr>
            {section.columns.map(([title]) => (
              <th key={title}>{title}</th>
            ))}
            {section.actions && <th>Action</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id ?? row.email ?? row.when ?? i}>
              {section.columns.map(([title, cell]) => (
                <td key={title} data-label={title}>
                  {cell(row)}
                </td>
              ))}
              {section.actions && (
                <td data-label="Action" className={styles.actions}>
                  {section.actions(row).map((action) => (
                    <button
                      key={action.label}
                      type="button"
                      className={action.danger ? styles.danger : ""}
                      onClick={() => act(action)}
                    >
                      {action.label}
                    </button>
                  ))}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
