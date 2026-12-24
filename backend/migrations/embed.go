// Package migrations holds the SQL this service adds to the Storely database.
package migrations

import "embed"

//go:embed *.sql
var Files embed.FS
