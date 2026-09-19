//
//  Callback.swift
//  NitroModules
//
//  Created by Marc Rousavy on 20.09.26.
//

import NitroModulesCxx

public protocol Callback<R, Arguments>: ~Copyable, ~Escapable {
  associatedtype R
  associatedtype Arguments

  func callAsFunction(_ arguments: Arguments) -> R
}

public extension Callback where Self: ~Copyable, Self: ~Escapable {
  func callAsFunction<each A>(_ args: repeat each A) -> R
    where Arguments == (repeat each A)
  {
    callAsFunction((repeat each args))
  }
}
