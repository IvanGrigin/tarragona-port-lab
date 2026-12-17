package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"time"
)

// Empty weight of tractor plus trailer by body type, kg. Assumptions for the prototype; a pilot takes the registered tare.
var tareKg = map[string]int{"curtain": 15000, "tipper": 14500, "tanker": 15500, "reefer": 16500, "van": 3500}

// weightMatches accepts a weighbridge reading within 5 % of tare plus the declared net weight.
func weightMatches(body string, netKg, grossKg int) bool {
	want := tareKg[body] + netKg
	diff := grossKg - want
	if diff < 0 {
		diff = -diff
	}
	return diff*20 <= want
}

func (c *cabinet) sealHash(seal string) string {
	sum := sha256.Sum256([]byte(c.st.Salt + "|seal|" + seal))
	return hex.EncodeToString(sum[:])
}

// Gate events form a hash chain: editing or removing a recorded event breaks every later link.
// Events written before the chain existed have no hash and are skipped.
func eventHash(e GateEvent) string {
	sum := sha256.Sum256([]byte(fmt.Sprintf("%s|%d|%s|%s|%s|%s|%s|%d", e.Prev, e.ID, e.At.UTC().Format(time.RFC3339Nano), e.Plate, e.Visit, e.Direction, e.Decision, e.Minutes)))
	return hex.EncodeToString(sum[:])
}

func chainIntact(events []GateEvent) (bool, int) {
	n, prev := 0, ""
	for _, e := range events {
		if e.Hash == "" {
			if n > 0 {
				return false, n
			}
			continue
		}
		if e.Hash != eventHash(e) || (n > 0 && e.Prev != prev) {
			return false, n
		}
		prev = e.Hash
		n++
	}
	return true, n
}

// The account data file is encrypted with AES-256-GCM when PORTLAB_CABINET_KEY is set; the key stays in the protected env.
var sealedPrefix = []byte("PLENC1:")

func stateCipher() (cipher.AEAD, error) {
	key := os.Getenv("PORTLAB_CABINET_KEY")
	if key == "" {
		return nil, nil
	}
	sum := sha256.Sum256([]byte("portlab-cabinet-at-rest|" + key))
	block, err := aes.NewCipher(sum[:])
	if err != nil {
		return nil, err
	}
	return cipher.NewGCM(block)
}

func sealState(plain []byte) ([]byte, error) {
	gcm, err := stateCipher()
	if gcm == nil || err != nil {
		return plain, err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return nil, err
	}
	out := append([]byte{}, sealedPrefix...)
	return append(out, base64.StdEncoding.EncodeToString(gcm.Seal(nonce, nonce, plain, sealedPrefix))...), nil
}

func openState(data []byte) ([]byte, error) {
	if !bytes.HasPrefix(data, sealedPrefix) {
		return data, nil // written before encryption was switched on; the next save encrypts it
	}
	gcm, err := stateCipher()
	if err != nil {
		return nil, err
	}
	if gcm == nil {
		return nil, errors.New("cabinet data is encrypted and PORTLAB_CABINET_KEY is not set")
	}
	raw, err := base64.StdEncoding.DecodeString(string(data[len(sealedPrefix):]))
	if err != nil || len(raw) < gcm.NonceSize() {
		return nil, errors.New("cabinet data is damaged")
	}
	return gcm.Open(nil, raw[:gcm.NonceSize()], raw[gcm.NonceSize():], sealedPrefix)
}
