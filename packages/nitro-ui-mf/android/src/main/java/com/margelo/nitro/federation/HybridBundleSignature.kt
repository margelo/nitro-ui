package com.margelo.nitro.federation

import com.margelo.nitro.core.ArrayBuffer
import java.security.KeyFactory
import java.security.MessageDigest
import java.security.PublicKey
import java.security.Signature
import java.security.SignatureException
import java.security.spec.X509EncodedKeySpec
import java.util.Base64

class HybridBundleSignature : HybridBundleSignatureSpec() {
  override fun sha256(data: ArrayBuffer): String {
    val digest = MessageDigest.getInstance("SHA-256")
    digest.update(data.getBuffer(false))
    return digest.digest().joinToString("") { byte -> "%02x".format(byte) }
  }

  override fun verifyRS256(message: String, signature: String, publicKey: String): Boolean {
    val signatureBytes = try {
      Base64.getUrlDecoder().decode(signature)
    } catch (error: IllegalArgumentException) {
      return false
    }

    val verifier = Signature.getInstance("SHA256withRSA")
    verifier.initVerify(makePublicKey(publicKey))
    verifier.update(message.toByteArray(Charsets.UTF_8))

    // Some providers throw for a malformed signature, such as one of the wrong length, instead of returning false.
    return try {
      verifier.verify(signatureBytes)
    } catch (error: SignatureException) {
      false
    }
  }

  /** Creates a key from a `-----BEGIN PUBLIC KEY-----` PEM, which holds a SubjectPublicKeyInfo. */
  private fun makePublicKey(pem: String): PublicKey {
    val body = pem
      .lineSequence()
      .map { line -> line.trim() }
      .filter { line -> line.isNotEmpty() && !line.startsWith("-----") }
      .joinToString("")

    val der = try {
      Base64.getDecoder().decode(body)
    } catch (error: IllegalArgumentException) {
      throw IllegalArgumentException("The public key is not valid PEM.", error)
    }

    return KeyFactory.getInstance("RSA").generatePublic(X509EncodedKeySpec(der))
  }

  companion object : HybridBundleSignatureSpec.Companion {
    override fun constructor() = HybridBundleSignature()
  }
}
